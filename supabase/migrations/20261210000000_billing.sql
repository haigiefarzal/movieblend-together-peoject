-- A6: pembayaran (Polar, Merchant of Record). Semua fitur bayar di belakang BILLING_ENABLED=false sampai izin komersial TMDB beres.
-- Aturan (CLAUDE.md): entitlement & item premium cuma ditulis handler webhook yang tanda tangannya udah diverifikasi dan
-- idempotent (event id dicatat); client nggak pernah nentuin harga/SKU/status bayar; refund nyabut item.

create table public.products (
  sku text primary key check (sku ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  polar_product_id text unique check (char_length(polar_product_id) between 1 and 100),
  item_id uuid not null references public.items (id),
  -- Buat tampilan aja; harga yang ditagih selalu dari produk di Polar.
  price_cents integer check (price_cents > 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "products: yang aktif boleh dibaca"
on public.products for select to anon, authenticated
using (active);

revoke all on public.products from anon, authenticated;
grant select (sku, item_id, price_cents, currency, active) on public.products to anon, authenticated;

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  sku text not null references public.products (sku),
  provider text not null check (provider in ('polar', 'paddle')),
  provider_order_id text not null check (char_length(provider_order_id) between 1 and 100),
  provider_event_id text not null check (char_length(provider_event_id) between 1 and 200),
  status text not null default 'active' check (status in ('active', 'refunded', 'revoked')),
  granted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id)
);

create trigger entitlements_set_updated_at
before update on public.entitlements
for each row execute function public.set_updated_at();

alter table public.entitlements enable row level security;

create policy "entitlements: baca punya sendiri"
on public.entitlements for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.entitlements from anon, authenticated;
grant select on public.entitlements to authenticated;

-- Log event webhook buat idempotensi: event yang sama nggak pernah diproses dua kali.
create table public.webhook_events (
  provider text not null check (provider in ('polar', 'paddle')),
  event_id text not null check (char_length(event_id) between 1 and 200),
  type text not null check (char_length(type) <= 100),
  result text,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;

-- Item premium: selain ada di inventori, wajib punya entitlement aktif.
create or replace function public.has_active_entitlement(p_user uuid, p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.entitlements e join public.products p on p.sku = e.sku
    where e.user_id = p_user and p.item_id = p_item and e.status = 'active'
  )
$$;

revoke execute on function public.has_active_entitlement(uuid, uuid) from public, anon, authenticated;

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
    if v_item.source <> 'starter'
       and not exists (select 1 from public.inventory where user_id = v_uid and item_id = v_item.id) then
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

-- Lepas item dari loadout seseorang (dipakai pas refund).
create or replace function public.unequip_everywhere(p_user uuid, p_slug text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_defaults constant jsonb := '{"hair": "default", "outfit": "default-outfit", "pose": "idle", "backdrop": "cinema-seats"}';
  v_loadout jsonb;
  v_key text;
begin
  select loadout into v_loadout from public.profiles where id = p_user for update;
  if v_loadout is null then
    return;
  end if;
  foreach v_key in array array['hair', 'outfit', 'pose', 'backdrop'] loop
    if v_loadout ->> v_key = p_slug then
      v_loadout := jsonb_set(v_loadout, array[v_key], v_defaults -> v_key);
    end if;
  end loop;
  if v_loadout ->> 'decoration' = p_slug then
    v_loadout := v_loadout - 'decoration';
  end if;
  v_loadout := jsonb_set(
    v_loadout, '{equipped}',
    coalesce((select jsonb_object_agg(k, v) from jsonb_each(coalesce(v_loadout -> 'equipped', '{}')) as e(k, v) where v #>> '{}' <> p_slug), '{}'::jsonb)
  );
  update public.profiles set loadout = v_loadout where id = p_user;
end;
$$;

revoke execute on function public.unequip_everywhere(uuid, text) from public, anon, authenticated;

/**
 * Order lunas (webhook terverifikasi) -> entitlement + item masuk inventori. Satu transaksi.
 * Balikin: 'duplicate' (event udah pernah diproses), 'granted', 'already_granted'.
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

/** Refund / chargeback -> entitlement refunded, item dicabut dari inventori dan dilepas dari loadout. Satu transaksi. */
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

-- Aset item premium: bucket privat, diakses lewat URL bertanda tangan 5 menit dari server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('premium', 'premium', false, 5242880, array['image/webp', 'image/png', 'application/octet-stream'])
on conflict (id) do nothing;
