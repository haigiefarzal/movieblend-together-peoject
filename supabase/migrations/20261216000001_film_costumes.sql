-- Koleksi kostum film + koin + trial 14 hari (permintaan owner 4 Des 2026, dikerjain Orang B tiruan/haigie; wilayah A, butuh review A).
-- Rencana lengkap: docs/film-costumes.md.
--
-- Aturan uang tetap sama (CLAUDE.md): saldo koin cuma NAMBAH lewat handler webhook pembayaran yang tanda tangannya udah dicek dan
-- idempotent (billing_grant, per order). Belanja pakai koin = RPC server (`buy_item_with_coins`, cuma service role) yang ngecek harga
-- dari tabel `items`, saldo, dan kepemilikan di satu transaksi. Client nggak pernah nentuin harga, saldo, atau kepemilikan.
--
-- Isi:
--   1. Kolom katalog (harga koin, koleksi, film, id TMDB)
--   2. Paket koin di `products`
--   3. Dompet + buku besar koin
--   4. Trial 14 hari per akun (sejak daftar) + equip_item baru
--   5. Beli pakai koin
--   6. Trial habis -> kostum yang belum dibeli dilepas
--   7. Webhook: paket koin (grant + refund penuh / sebagian), satu order diproses satu-satu (advisory lock)
--   8. cleanup_expired (+ lepas trial)
--   9. Data: kostum film gelombang 1 + paket koin (nonaktif)

-- ---------------------------------------------------------------------------
-- 1. Katalog
-- ---------------------------------------------------------------------------

alter table public.items
  add column price_coins integer check (price_coins between 1 and 100000),
  add column collection text check (collection in ('film')),
  add column film text check (film ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(film) <= 60),
  add column tmdb_id integer check (tmdb_id > 0),
  -- Item koin = item toko biasa (bukan premium berbasis entitlement): dimiliki lewat inventory yang ditulis RPC beli.
  add constraint items_coins_shop check (price_coins is null or (source = 'shop' and not premium)),
  -- Koleksi film selalu punya film + harga koin.
  add constraint items_film_collection check (
    (collection is null and film is null and tmdb_id is null)
    or (collection = 'film' and film is not null and price_coins is not null)
  );

create index items_collection_idx on public.items (collection) where collection is not null;

-- ---------------------------------------------------------------------------
-- 2. Paket koin = produk Polar tanpa item
-- ---------------------------------------------------------------------------

alter table public.products
  alter column item_id drop not null,
  add column coins integer check (coins between 1 and 100000),
  add constraint products_item_or_coins check ((item_id is null) <> (coins is null));

grant select (coins) on public.products to anon, authenticated;

/**
 * Isi paket (`coins`) dikunci begitu paketnya disambung ke produk Polar. Top-up dikasih sesuai isi paket pas webhook datang,
 * jadi kalau isinya diubah di tengah jalan, order yang lagi dibayar dapet jumlah beda dari yang dibeli. Ganti isi = SKU baru
 * (yang lama dinonaktifin). Refund selalu pakai jumlah yang dulu beneran masuk (`coin_ledger`), bukan isi paket.
 */
create or replace function public.products_coins_locked()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.coins is distinct from new.coins and old.polar_product_id is not null then
    raise exception 'pack_coins_locked' using errcode = '22023', hint = 'bikin SKU baru, nonaktifin yang lama';
  end if;
  return new;
end;
$$;

create trigger products_coins_locked before update of coins on public.products
for each row execute function public.products_coins_locked();

revoke execute on function public.products_coins_locked() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Dompet + buku besar koin. Client cuma baca punya sendiri; semua tulis lewat fungsi security definer.
-- ---------------------------------------------------------------------------

create table public.coin_wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Bisa minus di kasus pinggir: paket koin di-refund, item yang dibeli setelahnya dicabut (paling baru dulu) sampai saldo
  -- nggak minus, tapi kalau item-nya udah nggak ada lagi buat dicabut, sisanya tetap minus (ngeblok pembelian berikutnya).
  balance integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.coin_wallets enable row level security;

create policy "coin_wallets: baca punya sendiri"
on public.coin_wallets for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.coin_wallets from anon, authenticated;
grant select on public.coin_wallets to authenticated;

create table public.coin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('topup', 'purchase', 'refund', 'adjust')),
  -- topup / refund penuh: `polar:<order>`, refund sebagian: `polar:<order>:<total refund sejauh ini>`, purchase: `<user>:<item>:<n>` (n = pembelian ke-berapa item itu; beli lagi setelah dicabut
  -- refund = n+1), adjust: `revoke:<id baris purchase>`. Unik per alasan = penjaga kedua biar nggak dobel.
  ref text not null check (char_length(ref) between 1 and 200),
  item_id uuid references public.items (id) on delete set null,
  balance_after integer not null,
  created_at timestamptz not null default now(),
  unique (reason, ref)
);

create index coin_ledger_user_idx on public.coin_ledger (user_id, created_at desc);

alter table public.coin_ledger enable row level security;

create policy "coin_ledger: baca punya sendiri"
on public.coin_ledger for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.coin_ledger from anon, authenticated;
grant select on public.coin_ledger to authenticated;

/** Ubah saldo + catat di buku besar (satu-satunya jalan nulis saldo). Balikin saldo baru, atau null kalau ref udah pernah dicatat. */
create or replace function public.coin_apply(p_user uuid, p_delta integer, p_reason text, p_ref text, p_item uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
begin
  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  select balance into v_balance from public.coin_wallets where user_id = p_user for update;
  if exists (select 1 from public.coin_ledger where reason = p_reason and ref = p_ref) then
    return null;
  end if;
  update public.coin_wallets set balance = balance + p_delta, updated_at = now() where user_id = p_user
  returning balance into v_balance;
  insert into public.coin_ledger (user_id, delta, reason, ref, item_id, balance_after)
  values (p_user, p_delta, p_reason, p_ref, p_item, v_balance);
  return v_balance;
end;
$$;

revoke execute on function public.coin_apply(uuid, integer, text, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Trial kostum film: 14 hari per akun sejak daftar (keputusan owner)
-- ---------------------------------------------------------------------------

create or replace function public.costume_trial_ends(p_user uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select created_at + interval '14 days' from public.profiles where id = p_user
$$;

create or replace function public.in_costume_trial(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.costume_trial_ends(p_user) > now(), false)
$$;

revoke execute on function public.costume_trial_ends(uuid) from public, anon, authenticated;
revoke execute on function public.in_costume_trial(uuid) from public, anon, authenticated;
grant execute on function public.costume_trial_ends(uuid) to service_role;

/**
 * Pasang (atau lepas) item. Sama dengan versi A6, plus: item koleksi film boleh dipasang tanpa dimiliki selama trial.
 * Kepemilikan: starter = semua orang; selain itu wajib di inventory; premium wajib entitlement aktif.
 */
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
    select * into v_item from public.items where id = p_item_id and active;
    if not found then
      raise exception 'item_not_found' using errcode = 'P0002';
    end if;
    if not public.item_slot_ok(v_item.kind, v_item.rig2d, p_slot) then
      raise exception 'wrong_slot' using errcode = '22023';
    end if;
    v_owned := v_item.source = 'starter'
      or exists (select 1 from public.inventory where user_id = v_uid and item_id = v_item.id);
    if not v_owned and v_item.collection = 'film' and public.in_costume_trial(v_uid) then
      v_owned := true;
    end if;
    if not v_owned then
      raise exception 'not_owned' using errcode = '42501';
    end if;
    if v_item.premium and not public.has_active_entitlement(v_uid, v_item.id) then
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
-- 5. Beli item pakai koin (dipanggil route server POST /api/me/items/buy, setelah auth + Origin + rate limit + zod)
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
-- 6. Trial habis: kostum film yang belum dibeli dilepas dari loadout
-- ---------------------------------------------------------------------------

/** Semua slug yang lagi dipakai di satu loadout (slot utama + dekorasi + aksesori per soket). */
create or replace function public.loadout_slugs(p_loadout jsonb)
returns setof text
language sql
immutable
set search_path = ''
as $$
  select v from (
    select p_loadout ->> k as v from unnest(array['hair', 'outfit', 'pose', 'backdrop', 'decoration']) as k
    union all
    select e.value from jsonb_each_text(coalesce(p_loadout -> 'equipped', '{}'::jsonb)) as e
  ) s
  where v is not null
$$;

/** Satu orang (dipanggil malas tiap Ruang Ganti dibuka). Balikin jumlah item yang dilepas. */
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
  if public.in_costume_trial(p_user) then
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

/** Semua orang yang trial-nya udah habis (cron harian lewat cleanup_expired). */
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
  loop
    v_count := v_count + public.release_trial_items(v_user);
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.loadout_slugs(jsonb) from public, anon, authenticated;
revoke execute on function public.release_trial_items(uuid) from public, anon, authenticated;
revoke execute on function public.release_expired_trials() from public, anon, authenticated;
grant execute on function public.release_trial_items(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 7. Webhook: paket koin. Gantiin versi 20261213000001_hardening.sql (logika item nggak berubah).
-- ---------------------------------------------------------------------------

/**
 * Order lunas -> entitlement + (item masuk inventori | koin masuk dompet). Satu transaksi, idempotent per event dan per order.
 * Balikin: 'duplicate', 'refunded_before_paid', 'granted', 'already_granted'.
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
  v_active boolean;
begin
  -- Satu order diproses satu-satu (paid vs refunded bisa nyampe barengan dari Polar).
  perform pg_advisory_xact_lock(hashtextextended('polar:' || p_order, 0));
  insert into public.webhook_events (provider, event_id, type) values ('polar', p_event_id, p_type) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'duplicate';
  end if;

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

  v_active := exists (
    select 1 from public.entitlements
    where provider = 'polar' and provider_order_id = p_order and user_id = p_user and status = 'active'
  );
  if v_active and v_product.coins is not null then
    -- Paket koin: cuma sekali per order (ref unik di buku besar), event lain buat order yang sama nggak nambah lagi.
    perform public.coin_apply(p_user, v_product.coins, 'topup', 'polar:' || p_order);
  elsif v_active then
    insert into public.inventory (user_id, item_id) values (p_user, v_product.item_id) on conflict do nothing;
  end if;
  update public.webhook_events set result = case when v_rows = 1 then 'granted' else 'already_granted' end
  where provider = 'polar' and event_id = p_event_id;
  return case when v_rows = 1 then 'granted' else 'already_granted' end;
end;
$$;

/**
 * Saldo minus setelah koin top-up ditarik (refund penuh / sebagian): item yang dibeli pakai koin SETELAH top-up itu
 * (`p_after` = id baris topup) dicabut + dilepas, paling baru dulu, harganya dibalikin ke saldo, sampai saldo nggak minus
 * (prinsip A6: refund = barangnya dicabut). Item yang dibeli sebelum top-up itu nggak disentuh. Balikin jumlah item dicabut.
 */
create or replace function public.coin_settle_negative(p_user uuid, p_after bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
  v_buy public.coin_ledger%rowtype;
  v_item public.items%rowtype;
  v_revoked integer := 0;
begin
  select balance into v_balance from public.coin_wallets where user_id = p_user for update;
  if v_balance is null or v_balance >= 0 then
    return 0;
  end if;
  for v_buy in
    select l.* from public.coin_ledger l
    where l.user_id = p_user and l.reason = 'purchase' and l.item_id is not null and l.id > p_after
      and exists (select 1 from public.inventory inv where inv.user_id = l.user_id and inv.item_id = l.item_id)
    order by l.id desc
  loop
    exit when v_balance >= 0;
    select * into v_item from public.items where id = v_buy.item_id;
    delete from public.inventory where user_id = v_buy.user_id and item_id = v_buy.item_id;
    perform public.unequip_everywhere(v_buy.user_id, v_item.slug);
    v_balance := coalesce(
      public.coin_apply(v_buy.user_id, -v_buy.delta, 'adjust', 'revoke:' || v_buy.id, v_buy.item_id),
      (select balance from public.coin_wallets where user_id = p_user)
    );
    v_revoked := v_revoked + 1;
  end loop;
  return v_revoked;
end;
$$;

revoke execute on function public.coin_settle_negative(uuid, bigint) from public, anon, authenticated;

/** Koin yang udah ditarik buat satu order (refund sebagian `polar:<order>:<jumlah>` + refund penuh `polar:<order>`). */
create or replace function public.coin_refunded_for_order(p_user uuid, p_order text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(-delta), 0)::integer from public.coin_ledger
  where user_id = p_user and reason = 'refund'
    and (ref = 'polar:' || p_order or left(ref, char_length(p_order) + 7) = 'polar:' || p_order || ':');
$$;

revoke execute on function public.coin_refunded_for_order(uuid, text) from public, anon, authenticated;

/**
 * Refund penuh / chargeback -> entitlement refunded. Item: dicabut + dilepas. Paket koin: saldo dikurangi sisa koin yang dulu
 * beneran masuk (baris `topup` di buku besar, bukan isi paket sekarang) dikurangi yang udah ditarik refund sebagian. Saldo minus
 * -> `coin_settle_negative`. Order tanpa entitlement dicatat tombstone.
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
  v_product public.products%rowtype;
  v_item public.items%rowtype;
  v_topup public.coin_ledger%rowtype;
  v_rest integer;
  v_revoked integer := 0;
begin
  if p_status not in ('refunded', 'revoked') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  -- Satu order diproses satu-satu (paid vs refunded bisa nyampe barengan dari Polar).
  perform pg_advisory_xact_lock(hashtextextended('polar:' || p_order, 0));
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

  select * into v_product from public.products where sku = v_ent.sku;
  if v_product.coins is not null then
    -- Cuma kalau topup-nya beneran pernah masuk (ref sama), biar refund nggak ngurangin koin yang nggak pernah dikasih.
    select * into v_topup from public.coin_ledger where reason = 'topup' and ref = 'polar:' || p_order;
    if found then
      v_rest := v_topup.delta - public.coin_refunded_for_order(v_topup.user_id, p_order);
      if v_rest > 0 then
        perform public.coin_apply(v_topup.user_id, -v_rest, 'refund', 'polar:' || p_order);
      end if;
      v_revoked := public.coin_settle_negative(v_topup.user_id, v_topup.id);
    end if;
  else
    select * into v_item from public.items where id = v_product.item_id;
    if found and not public.has_active_entitlement(v_ent.user_id, v_item.id) then
      delete from public.inventory where user_id = v_ent.user_id and item_id = v_item.id;
      perform public.unequip_everywhere(v_ent.user_id, v_item.slug);
    end if;
  end if;
  update public.webhook_events set result = case when v_revoked > 0 then 'revoked:' || v_revoked || '_items' else 'revoked' end
  where provider = 'polar' and event_id = p_event_id;
  return 'revoked';
end;
$$;

/**
 * Refund sebagian (`order.refunded`, status `partially_refunded`). Item: tetap dipunya (aturan A6). Paket koin: koin ditarik
 * sebanding uang yang balik, dibulatkan ke atas: ceil(koin top-up × refunded / net), maks semua koin top-up itu.
 * `p_refunded` = total refund order itu sejauh ini (kumulatif, tanpa pajak), `p_net` = harga order setelah diskon, tanpa pajak
 * (field Polar `refunded_amount` / `net_amount`). Yang ditarik = target dikurangi yang udah ditarik sebelumnya, jadi event yang
 * nyampe dobel / nggak urut nggak narik dua kali. Saldo minus -> `coin_settle_negative`.
 * Order yang belum di-grant -> error (event nggak kecatat), Polar kirim ulang nanti setelah `order.paid` masuk.
 */
create or replace function public.billing_partial_refund(p_event_id text, p_type text, p_order text, p_refunded integer, p_net integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
  v_ent public.entitlements%rowtype;
  v_product public.products%rowtype;
  v_topup public.coin_ledger%rowtype;
  v_target integer;
  v_step integer := 0;
  v_revoked integer := 0;
  v_result text;
begin
  if p_refunded is null or p_net is null or p_refunded <= 0 or p_net <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  -- Satu order diproses satu-satu (paid vs refunded bisa nyampe barengan dari Polar).
  perform pg_advisory_xact_lock(hashtextextended('polar:' || p_order, 0));
  insert into public.webhook_events (provider, event_id, type) values ('polar', p_event_id, p_type) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'duplicate';
  end if;

  select * into v_ent from public.entitlements where provider = 'polar' and provider_order_id = p_order;
  if not found then
    raise exception 'order_not_granted' using errcode = 'P0002';
  end if;
  select * into v_product from public.products where sku = v_ent.sku;

  if v_ent.status <> 'active' then
    v_result := 'already_refunded';
  elsif v_product.coins is null then
    v_result := 'partial_item_kept';
  else
    select * into v_topup from public.coin_ledger where reason = 'topup' and ref = 'polar:' || p_order;
    if not found then
      v_result := 'no_topup';
    else
      v_target := least(v_topup.delta, ceil(v_topup.delta::numeric * p_refunded / p_net)::integer);
      v_step := v_target - public.coin_refunded_for_order(v_topup.user_id, p_order);
      if v_step > 0 then
        perform public.coin_apply(v_topup.user_id, -v_step, 'refund', 'polar:' || p_order || ':' || p_refunded);
        v_revoked := public.coin_settle_negative(v_topup.user_id, v_topup.id);
      end if;
      v_result := case
        when v_step <= 0 then 'partial_noop'
        when v_revoked > 0 then 'partial:-' || v_step || ':revoked:' || v_revoked || '_items'
        else 'partial:-' || v_step
      end;
    end if;
  end if;
  update public.webhook_events set result = v_result where provider = 'polar' and event_id = p_event_id;
  return 'partial_refund';
end;
$$;

revoke execute on function public.billing_grant(text, text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.billing_revoke(text, text, text, text) from public, anon, authenticated;
grant execute on function public.billing_grant(text, text, uuid, text, text) to service_role;
grant execute on function public.billing_revoke(text, text, text, text) to service_role;
revoke execute on function public.billing_partial_refund(text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.billing_partial_refund(text, text, text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Retensi (gantiin versi 20261215000001_lobby.sql, + lepas kostum trial yang habis)
-- ---------------------------------------------------------------------------

create or replace function public.cleanup_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rate integer;
  v_claims integer;
  v_invites integer;
  v_ops integer;
  v_events integer;
  v_sessions integer;
  v_messages integer;
  v_requests integer;
  v_reports integer;
  v_mutes integer;
  v_adults integer;
  v_trials integer;
begin
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics v_rate = row_count;
  delete from public.letterboxd_claims where expires_at < now();
  get diagnostics v_claims = row_count;
  delete from public.blends
  where (status = 'pending' and expires_at < now() - interval '30 days')
     or (status = 'declined' and updated_at < now() - interval '30 days');
  get diagnostics v_invites = row_count;
  delete from public.ops_events where at < now() - interval '30 days';
  get diagnostics v_ops = row_count;
  delete from public.events where at < now() - interval '400 days';
  get diagnostics v_events = row_count;

  delete from public.lobby_sessions where expires_at < now() - interval '1 day';
  get diagnostics v_sessions = row_count;
  delete from public.chat_messages where created_at < now() - interval '90 days';
  get diagnostics v_messages = row_count;
  delete from public.chat_requests
  where (status = 'declined' and responded_at < now() - interval '30 days')
     or (status = 'pending' and created_at < now() - interval '30 days');
  get diagnostics v_requests = row_count;
  delete from public.reports where status = 'closed' and closed_at < now() - interval '180 days';
  get diagnostics v_reports = row_count;
  delete from public.lobby_mutes where muted_until < now() and last_strike_at < now() - interval '30 days';
  get diagnostics v_mutes = row_count;

  v_adults := public.refresh_adults();
  -- Lepas kostum trial di sub-transaksi sendiri: kalau gagal, hapus retensi di atas tetap jalan (dicatat di ops_events).
  begin
    v_trials := public.release_expired_trials();
  exception when others then
    v_trials := null;
    insert into public.ops_events (level, source, code, message)
    values ('error', 'cleanup.release_expired_trials', left(sqlstate, 100), left(sqlerrm, 500));
  end;

  return jsonb_build_object(
    'rateLimits', v_rate, 'claims', v_claims, 'invites', v_invites, 'opsEvents', v_ops, 'events', v_events,
    'lobbySessions', v_sessions, 'chatMessages', v_messages, 'chatRequests', v_requests, 'reports', v_reports,
    'mutes', v_mutes, 'newAdults', v_adults, 'trialItemsReleased', v_trials
  );
end;
$$;

revoke execute on function public.cleanup_expired() from public, anon, authenticated;
grant execute on function public.cleanup_expired() to service_role;

-- ---------------------------------------------------------------------------
-- 9. Data. slug = nilai enum di character.riv (docs/characters.md) = gambar di components/character/pixel/film.ts.
--    Harga koin sementara (docs/film-costumes.md): umum 80, langka 120, epik 200, legendaris 300.
-- ---------------------------------------------------------------------------

insert into public.items (slug, name_key, kind, rarity, source, premium, frame2d, rig2d, unlock_rule, unlock_target, price_coins, collection, film, tmdb_id)
values
  -- Fight Club (1999)
  ('tyler-durden-fight-club', 'item.tylerDurdenFightClub', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'tyler-durden-fight-club'), null, null, 200, 'film', 'fight-club', 550),
  ('the-narrator-fight-club', 'item.theNarratorFightClub', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'the-narrator-fight-club'), null, null, 120, 'film', 'fight-club', 550),
  ('marla-singer-fight-club', 'item.marlaSingerFightClub', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'marla-singer-fight-club'), null, null, 120, 'film', 'fight-club', 550),
  ('soap-bar-fight-club', 'item.soapBarFightClub', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'handR', 'value', 'soap-bar-fight-club'), null, null, 80, 'film', 'fight-club', 550),
  -- Little Miss Sunshine (2006)
  ('olive-hoover-little-miss-sunshine', 'item.oliveHooverLittleMissSunshine', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'olive-hoover-little-miss-sunshine'), null, null, 200, 'film', 'little-miss-sunshine', 773),
  ('olive-glasses-little-miss-sunshine', 'item.oliveGlassesLittleMissSunshine', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'face', 'value', 'olive-glasses-little-miss-sunshine'), null, null, 80, 'film', 'little-miss-sunshine', 773),
  ('dwayne-hoover-little-miss-sunshine', 'item.dwayneHooverLittleMissSunshine', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'dwayne-hoover-little-miss-sunshine'), null, null, 120, 'film', 'little-miss-sunshine', 773),
  ('hoover-bus-little-miss-sunshine', 'item.hooverBusLittleMissSunshine', 'backdrop', 'epic', 'shop', false, null, jsonb_build_object('socket', 'backdrop', 'value', 'hoover-bus-little-miss-sunshine'), null, null, 200, 'film', 'little-miss-sunshine', 773),
  -- Justice League (2017)
  ('superman-justice-league', 'item.supermanJusticeLeague', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'superman-justice-league'), null, null, 200, 'film', 'justice-league', 141052),
  ('batman-justice-league', 'item.batmanJusticeLeague', 'outfit', 'legendary', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'batman-justice-league'), null, null, 300, 'film', 'justice-league', 141052),
  ('wonder-woman-justice-league', 'item.wonderWomanJusticeLeague', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'wonder-woman-justice-league'), null, null, 200, 'film', 'justice-league', 141052),
  ('wonder-tiara-justice-league', 'item.wonderTiaraJusticeLeague', 'accessory', 'rare', 'shop', false, null, jsonb_build_object('socket', 'head', 'value', 'wonder-tiara-justice-league'), null, null, 120, 'film', 'justice-league', 141052),
  ('the-flash-justice-league', 'item.theFlashJusticeLeague', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'the-flash-justice-league'), null, null, 200, 'film', 'justice-league', 141052),
  ('aquaman-justice-league', 'item.aquamanJusticeLeague', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'aquaman-justice-league'), null, null, 120, 'film', 'justice-league', 141052),
  ('cyborg-justice-league', 'item.cyborgJusticeLeague', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'cyborg-justice-league'), null, null, 200, 'film', 'justice-league', 141052),
  -- Spider-Man: Into the Spider-Verse (2018),
  ('miles-morales-into-the-spider-verse', 'item.milesMoralesIntoTheSpiderVerse', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'miles-morales-into-the-spider-verse'), null, null, 200, 'film', 'into-the-spider-verse', 324857),
  -- Joker (2019),
  ('arthur-fleck-joker', 'item.arthurFleckJoker', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'arthur-fleck-joker'), null, null, 200, 'film', 'joker', 475557),
  -- The Avengers (2012),
  ('iron-man-avengers', 'item.ironManAvengers', 'outfit', 'legendary', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'iron-man-avengers'), null, null, 300, 'film', 'avengers', 24428),
  ('thor-hammer-avengers', 'item.thorHammerAvengers', 'accessory', 'epic', 'shop', false, null, jsonb_build_object('socket', 'handR', 'value', 'thor-hammer-avengers'), null, null, 200, 'film', 'avengers', 24428),
  -- Black Panther (2018),
  ('black-panther-black-panther', 'item.blackPantherBlackPanther', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'black-panther-black-panther'), null, null, 200, 'film', 'black-panther', 284054),
  -- The Big Lebowski (1998),
  ('the-dude-the-big-lebowski', 'item.theDudeTheBigLebowski', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'the-dude-the-big-lebowski'), null, null, 120, 'film', 'the-big-lebowski', 115),
  -- Pulp Fiction (1994),
  ('mia-wallace-pulp-fiction', 'item.miaWallacePulpFiction', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'mia-wallace-pulp-fiction'), null, null, 200, 'film', 'pulp-fiction', 680),
  ('vincent-vega-pulp-fiction', 'item.vincentVegaPulpFiction', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'vincent-vega-pulp-fiction'), null, null, 120, 'film', 'pulp-fiction', 680),
  -- Taxi Driver (1976),
  ('travis-bickle-taxi-driver', 'item.travisBickleTaxiDriver', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'travis-bickle-taxi-driver'), null, null, 120, 'film', 'taxi-driver', 103),
  -- A Clockwork Orange (1971),
  ('alex-delarge-a-clockwork-orange', 'item.alexDelargeAClockworkOrange', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'alex-delarge-a-clockwork-orange'), null, null, 200, 'film', 'a-clockwork-orange', 185),
  ('alex-bowler-a-clockwork-orange', 'item.alexBowlerAClockworkOrange', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'head', 'value', 'alex-bowler-a-clockwork-orange'), null, null, 80, 'film', 'a-clockwork-orange', 185),
  -- The Royal Tenenbaums (2001),
  ('margot-tenenbaum-the-royal-tenenbaums', 'item.margotTenenbaumTheRoyalTenenbaums', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'margot-tenenbaum-the-royal-tenenbaums'), null, null, 120, 'film', 'the-royal-tenenbaums', 9428),
  -- The Life Aquatic with Steve Zissou (2004),
  ('steve-zissou-the-life-aquatic', 'item.steveZissouTheLifeAquatic', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'steve-zissou-the-life-aquatic'), null, null, 120, 'film', 'the-life-aquatic', 421),
  ('zissou-beanie-the-life-aquatic', 'item.zissouBeanieTheLifeAquatic', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'head', 'value', 'zissou-beanie-the-life-aquatic'), null, null, 80, 'film', 'the-life-aquatic', 421),
  -- Breakfast at Tiffany's (1961),
  ('holly-golightly-breakfast-at-tiffanys', 'item.hollyGolightlyBreakfastAtTiffanys', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'holly-golightly-breakfast-at-tiffanys'), null, null, 200, 'film', 'breakfast-at-tiffanys', 164),
  ('holly-sunglasses-breakfast-at-tiffanys', 'item.hollySunglassesBreakfastAtTiffanys', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'face', 'value', 'holly-sunglasses-breakfast-at-tiffanys'), null, null, 80, 'film', 'breakfast-at-tiffanys', 164),
  -- Drive (2011),
  ('driver-drive', 'item.driverDrive', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'driver-drive'), null, null, 120, 'film', 'drive', 64690),
  -- The Matrix (1999),
  ('neo-the-matrix', 'item.neoTheMatrix', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'neo-the-matrix'), null, null, 200, 'film', 'the-matrix', 603),
  ('neo-sunglasses-the-matrix', 'item.neoSunglassesTheMatrix', 'accessory', 'common', 'shop', false, null, jsonb_build_object('socket', 'face', 'value', 'neo-sunglasses-the-matrix'), null, null, 80, 'film', 'the-matrix', 603),
  -- Kill Bill: Vol. 1 (2003),
  ('beatrix-kiddo-kill-bill', 'item.beatrixKiddoKillBill', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'beatrix-kiddo-kill-bill'), null, null, 200, 'film', 'kill-bill', 24),
  ('beatrix-katana-kill-bill', 'item.beatrixKatanaKillBill', 'accessory', 'rare', 'shop', false, null, jsonb_build_object('socket', 'back', 'value', 'beatrix-katana-kill-bill'), null, null, 120, 'film', 'kill-bill', 24),
  -- Alien (1979),
  ('ellen-ripley-alien', 'item.ellenRipleyAlien', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'ellen-ripley-alien'), null, null, 120, 'film', 'alien', 348),
  -- La La Land (2016),
  ('mia-dolan-la-la-land', 'item.miaDolanLaLaLand', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'mia-dolan-la-la-land'), null, null, 120, 'film', 'la-la-land', 313369),
  -- Spirited Away (2001),
  ('chihiro-spirited-away', 'item.chihiroSpiritedAway', 'outfit', 'epic', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'chihiro-spirited-away'), null, null, 200, 'film', 'spirited-away', 129),
  -- The Shining (1980),
  ('jack-torrance-the-shining', 'item.jackTorranceTheShining', 'outfit', 'rare', 'shop', false, null, jsonb_build_object('socket', 'outfit', 'value', 'jack-torrance-the-shining'), null, null, 120, 'film', 'the-shining', 694),
  ('jack-axe-the-shining', 'item.jackAxeTheShining', 'accessory', 'rare', 'shop', false, null, jsonb_build_object('socket', 'handR', 'value', 'jack-axe-the-shining'), null, null, 120, 'film', 'the-shining', 694)
on conflict (slug) do update set
  name_key = excluded.name_key, kind = excluded.kind, rarity = excluded.rarity, source = excluded.source, premium = excluded.premium,
  frame2d = excluded.frame2d, rig2d = excluded.rig2d, unlock_rule = excluded.unlock_rule, unlock_target = excluded.unlock_target,
  price_coins = excluded.price_coins, collection = excluded.collection, film = excluded.film, tmdb_id = excluded.tmdb_id;

-- Paket koin. NONAKTIF + tanpa produk Polar: owner bikin produknya di Polar, isi polar_product_id + harga, lalu aktifin
-- (docs/launch.md). Harga di sini cuma tampilan; yang ditagih selalu harga di Polar.
insert into public.products (sku, polar_product_id, item_id, coins, price_cents, currency, active)
values
  ('coins-300', null, null, 300, 499, 'USD', false),
  ('coins-650', null, null, 650, 999, 'USD', false),
  ('coins-1400', null, null, 1400, 1999, 'USD', false)
on conflict (sku) do nothing;
