-- A4: undangan, persetujuan dua arah, hasil blend, cache rak.
-- Aturan (CLAUDE.md): blend baru dihitung setelah dua pihak setuju; data satu pihak nggak pernah tampil
-- ke pihak lain sebelum itu; hasil cuma bisa dibaca dua orang di dalamnya. Client nggak nulis apa pun di sini:
-- semua lewat API server (lib/blend/service.ts) setelah dicek.

create table public.blends (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid references public.profiles (id) on delete cascade,
  -- SHA-256 hex dari token undangan; token mentahnya cuma ada di link.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  inviter_relationship text not null check (inviter_relationship in ('bestie', 'partner', 'rival', 'family')),
  invitee_relationship text check (invitee_relationship in ('bestie', 'partner', 'rival', 'family')),
  relationship text check (relationship in ('bestie', 'partner', 'rival', 'family')), -- hasil kesepakatan
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  accepted_at timestamptz,
  -- Hasil (diisi server setelah setuju). Label tier TIDAK disimpan: dihitung dari score + relationship.
  score numeric(6, 3) check (score between 0 and 100),
  confidence text check (confidence in ('high', 'medium', 'low')),
  sub jsonb,
  reasons jsonb,
  personas jsonb,
  computed_at timestamptz,
  -- Versi publik yang disetujui anggota buat dibagi (kartu share / preview link).
  share jsonb not null default '{"public": false, "hideRatings": true, "hideUsernames": false}'::jsonb
    check (jsonb_typeof(share) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (invitee_id is null or invitee_id <> inviter_id),
  check (status <> 'accepted' or (invitee_id is not null and relationship is not null and accepted_at is not null))
);

create index blends_inviter_idx on public.blends (inviter_id);
create index blends_invitee_idx on public.blends (invitee_id);

create trigger blends_set_updated_at
before update on public.blends
for each row execute function public.set_updated_at();

alter table public.blends enable row level security;

-- Pengundang lihat undangannya sendiri (termasuk yang masih pending);
-- yang diundang baru bisa lihat setelah setuju.
create policy "blends: anggota baca"
on public.blends for select to authenticated
using (
  inviter_id = (select auth.uid())
  or (invitee_id = (select auth.uid()) and status = 'accepted')
);

revoke all on public.blends from anon, authenticated;
-- Semua kolom kecuali token_hash.
grant select (
  id, inviter_id, invitee_id, expires_at, inviter_relationship, invitee_relationship, relationship, status,
  accepted_at, score, confidence, sub, reasons, personas, computed_at, share, created_at, updated_at
) on public.blends to authenticated;

-- Cache 4 rak per blend (24 jam). Sinopsis per bahasa diisi saat dibaca dari film_texts.
create table public.blend_shelves (
  blend_id uuid primary key references public.blends (id) on delete cascade,
  shelves jsonb not null check (jsonb_typeof(shelves) = 'object'),
  computed_at timestamptz not null default now()
);

alter table public.blend_shelves enable row level security;

create policy "blend_shelves: anggota baca"
on public.blend_shelves for select to authenticated
using (
  exists (
    select 1 from public.blends b
    where b.id = blend_id
      and b.status = 'accepted'
      and (b.inviter_id = (select auth.uid()) or b.invitee_id = (select auth.uid()))
  )
);

revoke all on public.blend_shelves from anon, authenticated;
grant select on public.blend_shelves to authenticated;
