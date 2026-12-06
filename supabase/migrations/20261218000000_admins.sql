-- Admin item (permintaan owner 6 Des): akun di tabel `admins` boleh MAKAI semua item aktif (selera, kostum film, premium,
-- termasuk item yang ditambah nanti) tanpa syarat, tanpa trial, tanpa bayar.
--
-- Prinsip:
--   * Cuma ngubah aturan "boleh dipasang". Nggak nulis `inventory`, `entitlements`, atau koin, jadi aturan CLAUDE.md
--     "entitlement & item premium cuma ditulis webhook" tetap berlaku. Lencana publik (item selera di profil) tetap dari
--     inventori asli, jadi admin nggak dapet lencana yang nggak diraih.
--   * Siapa admin cuma bisa diisi lewat SQL Editor / service role. Client nggak bisa baca atau nulis tabelnya, dan
--     `is_admin` nggak bisa dipanggil client. Email/ID admin nggak pernah ditulis di repo (repo publik): lihat docs/security.md.
--   * Hapus baris = langsung balik normal: item yang nggak dimiliki ilang dari pilihan, dan yang lagi dipasang langsung
--     dilepas (trigger `admins_release_after_delete`).

-- ---------------------------------------------------------------------------
-- 1. Tabel admins
-- ---------------------------------------------------------------------------

create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  granted_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 200)
);

alter table public.admins enable row level security;
-- Tanpa policy = client ditolak semua. Plus cabut hak tabel biar dua lapis.
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = p_user)
$$;

revoke execute on function public.is_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Pasang item: admin = dianggap punya semua item aktif (versi 20261216000001 + cabang admin)
-- ---------------------------------------------------------------------------

create or replace function public.equip_item(p_slot text, p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_loadout jsonb;
  v_owned boolean;
  v_admin boolean;
  v_defaults constant jsonb := '{"hair": "default", "outfit": "default-outfit", "pose": "idle", "backdrop": "cinema-seats"}';
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_slot not in ('hair', 'outfit', 'pose', 'backdrop', 'decoration', 'aura', 'head', 'face', 'back', 'handL', 'handR', 'feet') then
    raise exception 'invalid_slot' using errcode = '22023';
  end if;

  select loadout into v_loadout from public.profiles where id = v_uid for update;
  if v_loadout is null then
    raise exception 'no_profile' using errcode = 'P0002';
  end if;

  if p_item_id is null then
    if v_defaults ? p_slot then
      v_loadout := jsonb_set(v_loadout, array[p_slot], v_defaults -> p_slot);
    elsif p_slot = 'decoration' then
      v_loadout := v_loadout - 'decoration';
    else
      v_loadout := jsonb_set(v_loadout, '{equipped}', coalesce(v_loadout -> 'equipped', '{}'::jsonb) - p_slot);
    end if;
  else
    -- Item nonaktif tetap ditolak, admin juga (item yang ditarik dari katalog).
    select * into v_item from public.items where id = p_item_id and active;
    if not found then
      raise exception 'item_not_found' using errcode = 'P0002';
    end if;
    if not public.item_slot_ok(v_item.kind, v_item.rig2d, p_slot) then
      raise exception 'wrong_slot' using errcode = '22023';
    end if;
    v_admin := public.is_admin(v_uid);
    v_owned := v_admin
      or v_item.source = 'starter'
      or exists (select 1 from public.inventory where user_id = v_uid and item_id = v_item.id);
    if not v_owned and v_item.collection = 'film' and public.in_costume_trial(v_uid) then
      v_owned := true;
    end if;
    if not v_owned then
      raise exception 'not_owned' using errcode = '42501';
    end if;
    if v_item.premium and not v_admin and not public.has_active_entitlement(v_uid, v_item.id) then
      raise exception 'not_owned' using errcode = '42501';
    end if;
    if p_slot in ('hair', 'outfit', 'pose', 'backdrop', 'decoration') then
      v_loadout := jsonb_set(v_loadout, array[p_slot], to_jsonb(v_item.slug));
    else
      v_loadout := jsonb_set(v_loadout, '{equipped}', coalesce(v_loadout -> 'equipped', '{}'::jsonb) || jsonb_build_object(p_slot, v_item.slug));
    end if;
  end if;

  update public.profiles set loadout = v_loadout where id = v_uid;
  return v_loadout;
end;
$$;

revoke execute on function public.equip_item(text, uuid) from public, anon;
grant execute on function public.equip_item(text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Beli pakai koin: admin udah "punya" semua -> already_owned, koin nggak kepotong
-- ---------------------------------------------------------------------------

create or replace function public.buy_item_with_coins(p_user uuid, p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.items%rowtype;
  v_balance integer;
  v_n integer;
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'no_profile' using errcode = 'P0002';
  end if;
  select * into v_item from public.items where id = p_item_id and active;
  if not found or v_item.price_coins is null then
    raise exception 'not_for_sale' using errcode = 'P0002';
  end if;
  if public.is_admin(p_user) then
    raise exception 'already_owned' using errcode = '23505';
  end if;

  -- Kunci dompet dulu: dua klik "beli" barengan antri di sini, yang kedua kena already_owned.
  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  select balance into v_balance from public.coin_wallets where user_id = p_user for update;

  if exists (select 1 from public.inventory where user_id = p_user and item_id = v_item.id) then
    raise exception 'already_owned' using errcode = '23505';
  end if;
  if v_balance < v_item.price_coins then
    raise exception 'insufficient_coins' using errcode = '22023';
  end if;

  -- Pembelian ke-n item ini (dompet udah dikunci, jadi hitungannya stabil). Dicabut karena refund lalu dibeli lagi = n+1.
  select count(*) into v_n from public.coin_ledger where user_id = p_user and reason = 'purchase' and item_id = v_item.id;
  v_balance := public.coin_apply(p_user, -v_item.price_coins, 'purchase', p_user::text || ':' || v_item.id::text || ':' || v_n, v_item.id);
  if v_balance is null then
    raise exception 'already_owned' using errcode = '23505';
  end if;
  insert into public.inventory (user_id, item_id) values (p_user, v_item.id);
  return jsonb_build_object('balance', v_balance, 'itemId', v_item.id, 'slug', v_item.slug);
end;
$$;

revoke execute on function public.buy_item_with_coins(uuid, uuid) from public, anon, authenticated;
grant execute on function public.buy_item_with_coins(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Trial habis: kostum film admin nggak pernah dilepas
-- ---------------------------------------------------------------------------

create or replace function public.release_trial_items(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_count integer := 0;
begin
  if public.in_costume_trial(p_user) or public.is_admin(p_user) then
    return 0;
  end if;
  for v_slug in
    select i.slug
    from public.profiles p
    cross join lateral public.loadout_slugs(p.loadout) as s(slug)
    join public.items i on i.slug = s.slug and i.collection = 'film'
    where p.id = p_user
      and not exists (select 1 from public.inventory inv where inv.user_id = p_user and inv.item_id = i.id)
  loop
    perform public.unequip_everywhere(p_user, v_slug);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.release_expired_trials()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_count integer := 0;
begin
  for v_user in
    select distinct p.id
    from public.profiles p
    cross join lateral public.loadout_slugs(p.loadout) as s(slug)
    join public.items i on i.slug = s.slug and i.collection = 'film'
    where p.created_at + interval '14 days' <= now()
      and not exists (select 1 from public.inventory inv where inv.user_id = p.id and inv.item_id = i.id)
      and not exists (select 1 from public.admins a where a.user_id = p.id)
  loop
    v_count := v_count + public.release_trial_items(v_user);
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.release_trial_items(uuid) from public, anon, authenticated;
revoke execute on function public.release_expired_trials() from public, anon, authenticated;
grant execute on function public.release_trial_items(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Admin dicabut: item yang nggak dimiliki dilepas (langsung lewat trigger, plus tiap Ruang Ganti dibuka)
-- ---------------------------------------------------------------------------

/**
 * Lepas semua item yang lagi dipasang tapi nggak boleh dipakai lagi (bukan starter, nggak di inventori, premium tanpa
 * entitlement, kostum film di luar trial). Buat bekas admin + trial habis; orang biasa yang item-nya sah dapet 0. Admin = 0.
 */
create or replace function public.release_unowned_items(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_count integer := 0;
  v_trial boolean;
begin
  if public.is_admin(p_user) then
    return 0;
  end if;
  -- Kunci profil dulu (sama dengan equip_item): pasang item barengan nunggu di sini. Profil nggak ada (akun lagi dihapus) = 0.
  perform 1 from public.profiles where id = p_user for update;
  if not found then
    return 0;
  end if;
  v_trial := public.in_costume_trial(p_user);
  for v_slug in
    select i.slug
    from public.profiles p
    cross join lateral public.loadout_slugs(p.loadout) as s(slug)
    join public.items i on i.slug = s.slug
    where p.id = p_user
      and i.source <> 'starter'
      -- Item biasa punya collection NULL: wajib `is distinct from`, bukan `=` (NULL bikin barisnya kebuang selama trial).
      and (i.collection is distinct from 'film' or not v_trial)
      and (
        not exists (select 1 from public.inventory inv where inv.user_id = p_user and inv.item_id = i.id)
        or (i.premium and not public.has_active_entitlement(p_user, i.id))
      )
  loop
    -- Cek ulang (statement baru = data terbaru): item yang baru aja dibeli pakai koin barengan nggak ikut dilepas.
    continue when exists (
      select 1 from public.items i join public.inventory inv on inv.item_id = i.id and inv.user_id = p_user
      where i.slug = v_slug and (not i.premium or public.has_active_entitlement(p_user, i.id))
    );
    perform public.unequip_everywhere(p_user, v_slug);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.release_unowned_items(uuid) from public, anon, authenticated;
grant execute on function public.release_unowned_items(uuid) to service_role;

/** Baris admin dihapus (dicabut, atau akun dihapus = no-op) -> item yang nggak dimiliki langsung dilepas, nggak nunggu Ruang Ganti. */
create or replace function public.admins_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.release_unowned_items(old.user_id);
  return null;
end;
$$;

revoke execute on function public.admins_after_delete() from public, anon, authenticated;

create trigger admins_release_after_delete
  after delete on public.admins
  for each row execute function public.admins_after_delete();
