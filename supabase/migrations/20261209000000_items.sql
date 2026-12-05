-- A5: katalog item, inventori, loadout (yang dipakai), bucket PFP.
-- Aturan (CLAUDE.md): client nggak pernah ngasih item ke dirinya sendiri; pasang item lewat RPC yang ngecek
-- inventori di server; item premium cuma lewat entitlement dari webhook (A6 nambah cek entitlement).

create table public.items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name_key text not null check (name_key ~ '^item\.[A-Za-z0-9]+$'), -- key i18n, mis. item.filmStrip
  kind text not null check (kind in ('hair', 'outfit', 'accessory', 'aura', 'pose', 'backdrop', 'decoration')),
  rarity text not null check (rarity in ('common', 'rare', 'epic', 'legendary')),
  source text not null check (source in ('starter', 'taste', 'duo', 'seasonal', 'shop')),
  premium boolean not null default false,
  frame2d jsonb check (frame2d is null or jsonb_typeof(frame2d) = 'object'), -- { animated, still } bingkai PFP
  rig2d jsonb check (rig2d is null or jsonb_typeof(rig2d) = 'object'), -- { socket, value } di karakter Rive
  unlock_rule text check (unlock_rule ~ '^(genre:[0-9]+:watched|rating4plus:count|decades:distinct|week:watched:max)$'),
  unlock_target integer check (unlock_target > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((unlock_rule is null) = (unlock_target is null)),
  check (source <> 'taste' or unlock_rule is not null),
  check (not premium or source = 'shop')
);

alter table public.items enable row level security;

create policy "items: katalog aktif boleh dibaca semua"
on public.items for select to anon, authenticated
using (active);

revoke all on public.items from anon, authenticated;
grant select on public.items to anon, authenticated;

create table public.inventory (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  acquired_at timestamptz not null default now(),
  duo_partner_id uuid references public.profiles (id) on delete set null,
  primary key (user_id, item_id)
);

alter table public.inventory enable row level security;

create policy "inventory: baca punya sendiri"
on public.inventory for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.inventory from anon, authenticated;
grant select on public.inventory to authenticated;

-- Loadout = item yang lagi dipakai. Client cuma bisa ngubah lewat fungsi di bawah (kolom ini nggak ada di grant update).
alter table public.profiles
  add column loadout jsonb not null default '{"hair": "default", "outfit": "default-outfit", "pose": "idle", "backdrop": "cinema-seats", "skinTone": "#C68863", "equipped": {}}'::jsonb
    check (jsonb_typeof(loadout) = 'object');

-- Slot loadout yang valid per jenis item.
create or replace function public.item_slot_ok(p_kind text, p_rig2d jsonb, p_slot text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'hair' then p_slot = 'hair'
    when 'outfit' then p_slot = 'outfit'
    when 'pose' then p_slot = 'pose'
    when 'backdrop' then p_slot = 'backdrop'
    when 'decoration' then p_slot = 'decoration'
    when 'aura' then p_slot = 'aura'
    when 'accessory' then p_slot in ('head', 'face', 'back', 'handL', 'handR', 'feet') and p_rig2d ->> 'socket' = p_slot
    else false
  end
$$;

/**
 * Pasang (atau lepas, p_item_id null) item di slot loadout milik user yang login.
 * Cek: item aktif, slot cocok, dan dimiliki (starter = gratis buat semua; sisanya wajib ada di inventory).
 * hair/outfit/pose/backdrop nggak bisa dikosongin (balik ke default).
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

-- Warna kulit karakter: bebas pilih, tapi cuma hex.
create or replace function public.set_skin_tone(p_tone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_loadout jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_tone !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'invalid_tone' using errcode = '22023';
  end if;
  update public.profiles set loadout = jsonb_set(loadout, '{skinTone}', to_jsonb(upper(p_tone)))
  where id = v_uid
  returning loadout into v_loadout;
  return v_loadout;
end;
$$;

revoke execute on function public.set_skin_tone(text) from public, anon;
grant execute on function public.set_skin_tone(text) to authenticated;

-- PFP: bucket publik (gambar profil memang publik), nulis cuma lewat server (service role, setelah dicek & diolah).
-- Nggak ada policy insert/update/delete di storage.objects buat client = default tolak.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pfp', 'pfp', true, 1048576, array['image/webp'])
on conflict (id) do nothing;
