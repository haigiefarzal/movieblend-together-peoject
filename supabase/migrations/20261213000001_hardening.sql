-- Hari 13: perbaikan hasil security review (lihat docs/security.md).
-- 1. rate_limit_peek: cek batas tanpa nambah hitungan (login: hitung per email cuma kalau captcha lolos).
-- 2. bump_claim_attempts: tambah percobaan verifikasi MB-XXXX secara atomik.
-- 3. set_pfp: ganti foto profil di loadout secara atomik (nggak nimpa slot lain yang dipasang barengan).
-- 4. Refund yang datang sebelum "paid": dicatat (tombstone), "paid" yang telat nggak ngasih item.
-- 5. Bentuk kolom privacy/locale/time_zone dikunci; pengguna di bawah 18 dipaksa privat + tanpa chat.
-- 6. Batas 20.000 tontonan per user.
-- Semua fungsi baru cuma buat server (service role); client ditolak.

-- ---------------------------------------------------------------------------
-- 1. rate_limit_peek
-- ---------------------------------------------------------------------------

/**
 * Sama kayak rate_limit_hit tapi cuma baca: "kalau di-hit sekarang, hasilnya apa?" Dengan c = hitungan di jendela
 * sekarang (0 kalau belum ada): allowed = c + 1 <= p_limit, remaining = max(p_limit - (c + 1), 0),
 * reset_at = akhir jendela (persis yang bakal dilaporin rate_limit_hit). Hitungan nggak berubah.
 */
create or replace function public.rate_limit_peek(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 7 * 86400 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  v_start := to_timestamp(floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds);
  select r.count into v_count from public.rate_limits r where r.key = p_key and r.window_start = v_start;
  v_count := coalesce(v_count, 0);
  return query select v_count + 1 <= p_limit, greatest(p_limit - (v_count + 1), 0), v_start + make_interval(secs => p_window_seconds);
end;
$$;

revoke execute on function public.rate_limit_peek(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_peek(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 2. bump_claim_attempts
-- ---------------------------------------------------------------------------

/**
 * Tambah 1 percobaan ke klaim MB-XXXX yang masih berlaku, maksimal p_max. Satu UPDATE (atomik: request paralel
 * nggak bisa lewat batas). Balikin jumlah percobaan baru, atau NULL kalau klaim nggak ada / kedaluwarsa / udah habis.
 */
create or replace function public.bump_claim_attempts(p_user uuid, p_max integer)
returns integer
language sql
security definer
set search_path = ''
as $$
  update public.letterboxd_claims
  set attempts = attempts + 1
  where user_id = p_user and expires_at > now() and attempts < p_max
  returning attempts;
$$;

revoke execute on function public.bump_claim_attempts(uuid, integer) from public, anon, authenticated;
grant execute on function public.bump_claim_attempts(uuid, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 3. set_pfp
-- ---------------------------------------------------------------------------

/**
 * Pasang foto profil ({ kind: 'upload' | 'headshot', url }) di loadout, atau lepas kalau p_pfp NULL.
 * Cuma nyentuh key 'pfp' (slot lain yang dipasang barengan lewat equip_item tetap). Balikin pfp SEBELUMNYA
 * (buat bersihin file lama dengan aman), NULL kalau belum ada.
 */
create or replace function public.set_pfp(p_user uuid, p_pfp jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev jsonb;
begin
  if p_pfp is not null and not (
    jsonb_typeof(p_pfp) = 'object'
    and p_pfp ?& array['kind', 'url']
    and (p_pfp - array['kind', 'url']) = '{}'::jsonb
    and p_pfp ->> 'kind' in ('upload', 'headshot')
    and jsonb_typeof(p_pfp -> 'url') = 'string'
    and char_length(p_pfp ->> 'url') between 1 and 500
  ) then
    raise exception 'invalid_pfp' using errcode = '22023';
  end if;

  select loadout -> 'pfp' into v_prev from public.profiles where id = p_user for update;
  if not found then
    raise exception 'unknown_user' using errcode = 'P0002';
  end if;

  update public.profiles
  set loadout = case when p_pfp is null then loadout - 'pfp' else jsonb_set(loadout, '{pfp}', p_pfp) end
  where id = p_user;
  return v_prev;
end;
$$;

revoke execute on function public.set_pfp(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.set_pfp(uuid, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Refund sebelum "paid" (tombstone)
-- ---------------------------------------------------------------------------

-- Order yang di-refund waktu entitlement-nya belum ada. "paid" yang datang belakangan (retry webhook) nggak ngasih item.
create table public.billing_refunded_orders (
  provider text not null default 'polar' check (provider in ('polar', 'paddle')),
  order_id text not null check (char_length(order_id) between 1 and 200),
  event_id text not null check (char_length(event_id) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (provider, order_id)
);

alter table public.billing_refunded_orders enable row level security;
revoke all on public.billing_refunded_orders from anon, authenticated;

/**
 * Order lunas (webhook terverifikasi) -> entitlement + item masuk inventori. Satu transaksi.
 * Balikin: 'duplicate' (event udah pernah diproses), 'refunded_before_paid' (order udah di-refund duluan),
 * 'granted', 'already_granted'.
 */
create or replace function public.billing_grant(p_event_id text, p_type text, p_user uuid, p_polar_product text, p_order text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_rows integer;
begin
  insert into public.webhook_events (provider, event_id, type) values ('polar', p_event_id, p_type) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'duplicate';
  end if;

  -- Refund udah datang duluan: event dicatat selesai, tanpa entitlement & item.
  if exists (select 1 from public.billing_refunded_orders where provider = 'polar' and order_id = p_order) then
    update public.webhook_events set result = 'refunded_before_paid' where provider = 'polar' and event_id = p_event_id;
    return 'refunded_before_paid';
  end if;

  select * into v_product from public.products where polar_product_id = p_polar_product;
  if not found then
    raise exception 'unknown_product' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unknown_user' using errcode = 'P0002';
  end if;

  insert into public.entitlements (user_id, sku, provider, provider_order_id, provider_event_id)
  values (p_user, v_product.sku, 'polar', p_order, p_event_id)
  on conflict (provider, provider_order_id) do nothing;
  get diagnostics v_rows = row_count;

  -- Item cuma masuk kalau entitlement-nya aktif (event "paid" yang telat datang setelah refund nggak ngembaliin item).
  if exists (
    select 1 from public.entitlements
    where provider = 'polar' and provider_order_id = p_order and user_id = p_user and status = 'active'
  ) then
    insert into public.inventory (user_id, item_id) values (p_user, v_product.item_id) on conflict do nothing;
  end if;
  update public.webhook_events set result = case when v_rows = 1 then 'granted' else 'already_granted' end
  where provider = 'polar' and event_id = p_event_id;
  return case when v_rows = 1 then 'granted' else 'already_granted' end;
end;
$$;

/**
 * Refund / chargeback -> entitlement refunded, item dicabut dari inventori dan dilepas dari loadout. Satu transaksi.
 * Order yang belum punya entitlement ('unknown_order') dicatat sebagai tombstone biar "paid" yang telat ditolak.
 */
create or replace function public.billing_revoke(p_event_id text, p_type text, p_order text, p_status text default 'refunded')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
  v_ent public.entitlements%rowtype;
  v_item public.items%rowtype;
begin
  if p_status not in ('refunded', 'revoked') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  insert into public.webhook_events (provider, event_id, type) values ('polar', p_event_id, p_type) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'duplicate';
  end if;

  update public.entitlements set status = p_status
  where provider = 'polar' and provider_order_id = p_order and status = 'active'
  returning * into v_ent;
  if not found then
    insert into public.billing_refunded_orders (provider, order_id, event_id) values ('polar', p_order, p_event_id)
    on conflict do nothing;
    update public.webhook_events set result = 'unknown_order' where provider = 'polar' and event_id = p_event_id;
    return 'unknown_order';
  end if;

  select i.* into v_item from public.items i join public.products p on p.item_id = i.id where p.sku = v_ent.sku;
  -- Cabut item kalau nggak ada entitlement aktif lain buat item yang sama.
  if not public.has_active_entitlement(v_ent.user_id, v_item.id) then
    delete from public.inventory where user_id = v_ent.user_id and item_id = v_item.id;
    perform public.unequip_everywhere(v_ent.user_id, v_item.slug);
  end if;
  update public.webhook_events set result = 'revoked' where provider = 'polar' and event_id = p_event_id;
  return 'revoked';
end;
$$;

revoke execute on function public.billing_grant(text, text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.billing_revoke(text, text, text, text) from public, anon, authenticated;
grant execute on function public.billing_grant(text, text, uuid, text, text) to service_role;
grant execute on function public.billing_revoke(text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 5. privacy / locale / time_zone + aturan di bawah 18
-- ---------------------------------------------------------------------------

/** Aturan di bawah 18 (CLAUDE.md): emote + Ajak Blend aja, Rak Film privat, nggak muncul di Lobi, nggak bisa chat. */
create or replace function public.profiles_enforce_minor_privacy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.is_adult then
    new.privacy := coalesce(new.privacy, '{}'::jsonb) || jsonb_build_object('showInLobby', false, 'shelf', 'private', 'chat', 'nobody');
  end if;
  return new;
end;
$$;

revoke execute on function public.profiles_enforce_minor_privacy() from public, anon, authenticated;

create trigger profiles_enforce_minor_privacy
before insert or update of privacy, is_adult on public.profiles
for each row execute function public.profiles_enforce_minor_privacy();

-- Data lama dirapiin dulu biar constraint di bawah nggak gagal di produksi (trigger di atas ikut maksa yang di bawah 18).
update public.profiles
set privacy = case
  when jsonb_typeof(privacy) = 'object'
    and privacy ?& array['showInLobby', 'shelf', 'chat']
    and (privacy - array['showInLobby', 'shelf', 'chat']) = '{}'::jsonb
    and jsonb_typeof(privacy -> 'showInLobby') = 'boolean'
    and privacy ->> 'shelf' in ('public', 'mutuals', 'private')
    and privacy ->> 'chat' in ('mutuals', 'requests', 'nobody')
  then privacy
  else '{"showInLobby": false, "shelf": "private", "chat": "mutuals"}'::jsonb
end;

update public.profiles set locale = null where locale is not null and locale !~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$';
update public.profiles set time_zone = null where time_zone is not null and time_zone !~ '^[A-Za-z0-9_+/-]+$';

alter table public.profiles
  add constraint profiles_privacy_shape check (
    jsonb_typeof(privacy) = 'object'
    and pg_column_size(privacy) < 512
    and privacy ?& array['showInLobby', 'shelf', 'chat']
    and (privacy - array['showInLobby', 'shelf', 'chat']) = '{}'::jsonb
    and jsonb_typeof(privacy -> 'showInLobby') = 'boolean'
    and jsonb_typeof(privacy -> 'shelf') = 'string'
    and privacy ->> 'shelf' in ('public', 'mutuals', 'private')
    and jsonb_typeof(privacy -> 'chat') = 'string'
    and privacy ->> 'chat' in ('mutuals', 'requests', 'nobody')
  ),
  -- BCP 47 sederhana (en, id, en-US, zh-Hant-TW). Panjang 2–35 udah dicek di init.
  add constraint profiles_locale_format check (locale ~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  -- IANA (Asia/Jakarta, America/Argentina/Buenos_Aires, Etc/GMT+7). Panjang 1–64 udah dicek di init.
  add constraint profiles_time_zone_format check (time_zone ~ '^[A-Za-z0-9_+/-]+$');
-- region udah dikunci di init: ^[A-Z]{2}$ (ISO 3166-1).

-- ---------------------------------------------------------------------------
-- 6. Batas tontonan per user
-- ---------------------------------------------------------------------------

/**
 * Maks 20.000 tontonan per user (pengguna Letterboxd paling rajin sekitar 10 ribuan). Ngejaga dari tabel watches
 * yang diisi seluruh katalog (rak seenTogether, profil publik, dan undangan baca semua baris). Jalan sekali per
 * statement (upsert 1.000 baris = 1 hitungan). Invoker: lewat RLS user cuma bisa nambah & ngitung baris sendiri.
 */
create or replace function public.watches_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from (select distinct user_id from new_rows) u
    where (select count(*) from public.watches w where w.user_id = u.user_id) > 20000
  ) then
    raise exception 'too_many_watches' using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke execute on function public.watches_cap() from public, anon, authenticated;

create trigger watches_cap
after insert on public.watches
referencing new table as new_rows
for each statement execute function public.watches_cap();

-- ---------------------------------------------------------------------------
-- 7. Kartu share publik butuh persetujuan DUA anggota
-- ---------------------------------------------------------------------------
-- Bentuk baru blends.share: { a: pilihan pengundang, b: pilihan yang diundang }, tiap pilihan
-- { public, hideRatings, hideUsernames }. Versi publik efektif (dihitung di server, lib/blend):
-- public = a.public && b.public; hideRatings/hideUsernames = a || b (yang paling privat menang).

/** Satu pilihan share: objek dengan tepat 3 key boolean. */
create or replace function public.is_share_choice(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(p) = 'object'
    and p ?& array['public', 'hideRatings', 'hideUsernames']
    and (p - array['public', 'hideRatings', 'hideUsernames']) = '{}'::jsonb
    and jsonb_typeof(p -> 'public') = 'boolean'
    and jsonb_typeof(p -> 'hideRatings') = 'boolean'
    and jsonb_typeof(p -> 'hideUsernames') = 'boolean',
    false
  );
$$;

-- Bentuk lama (datar) -> dua pilihan, public = false (persetujuan lama dari satu orang nggak dianggap dua-duanya).
update public.blends
set share = jsonb_build_object(
  'a', v.choice,
  'b', v.choice
)
from (
  select id,
    jsonb_build_object(
      'public', false,
      'hideRatings', case when jsonb_typeof(share -> 'hideRatings') = 'boolean' then (share -> 'hideRatings')::boolean else true end,
      'hideUsernames', case when jsonb_typeof(share -> 'hideUsernames') = 'boolean' then (share -> 'hideUsernames')::boolean else false end
    ) as choice
  from public.blends
  where not (share ? 'a' and share ? 'b' and public.is_share_choice(share -> 'a') and public.is_share_choice(share -> 'b'))
) v
where public.blends.id = v.id;

alter table public.blends drop constraint if exists blends_share_check;
alter table public.blends
  alter column share set default
    '{"a": {"public": false, "hideRatings": true, "hideUsernames": false}, "b": {"public": false, "hideRatings": true, "hideUsernames": false}}'::jsonb,
  add constraint blends_share_shape check (
    jsonb_typeof(share) = 'object'
    and share ?& array['a', 'b']
    and (share - array['a', 'b']) = '{}'::jsonb
    and public.is_share_choice(share -> 'a')
    and public.is_share_choice(share -> 'b')
  );

/**
 * Simpan pilihan share satu anggota (p_side 'a' = pengundang, 'b' = yang diundang). Satu UPDATE atomik, cuma nyentuh
 * sisi itu (dua anggota yang nyimpen barengan sama-sama kesimpan). Cuma blend yang udah 'accepted'.
 * Balikin share lengkap yang baru, atau NULL kalau blend-nya nggak ada / belum disetujui.
 * Keanggotaan (siapa sisi a/b) dicek di server (lib/blend) sebelum manggil ini.
 */
create or replace function public.set_share_choice(p_blend uuid, p_side text, p_choice jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share jsonb;
begin
  if p_side is null or p_side not in ('a', 'b') then
    raise exception 'invalid_side' using errcode = '22023';
  end if;
  if not public.is_share_choice(p_choice) then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  update public.blends
  set share = jsonb_set(share, array[p_side], p_choice)
  where id = p_blend and status = 'accepted'
  returning share into v_share;
  return v_share;
end;
$$;

revoke execute on function public.set_share_choice(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.set_share_choice(uuid, text, jsonb) to service_role;
