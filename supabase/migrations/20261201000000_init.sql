-- MovieBlend hari 1: profil, katalog film, tontonan, cache pencocokan TMDB.
-- Aturan: RLS nyala di SEMUA tabel, default tolak. Policy cuma dibuka seperlunya.
-- Tabel blend/undangan nyusul di A4 (hari 8).

-- ---------------------------------------------------------------------------
-- Helper
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: satu baris per akun (dibuat otomatis saat daftar)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Username Letterboxd yang disambungkan (huruf, angka, underscore). Unik tanpa beda huruf besar/kecil.
  username text check (username ~ '^[A-Za-z0-9_]{1,30}$'),
  source text check (source in ('rss', 'zip')),
  -- Diisi server setelah verifikasi kode di RSS (atau otomatis lewat ZIP). Client nggak boleh nulis.
  verified boolean not null default false,
  region text check (region ~ '^[A-Z]{2}$'),          -- ISO 3166-1
  locale text check (char_length(locale) between 2 and 35), -- BCP 47
  time_zone text check (char_length(time_zone) between 1 and 64), -- IANA
  -- Default false: aturan pengguna di bawah 18 berlaku sampai tahun lahir dikonfirmasi server.
  is_adult boolean not null default false,
  signature_color text check (signature_color ~ '^#[0-9A-Fa-f]{6}$'),
  privacy jsonb not null default '{"showInLobby": false, "shelf": "private", "chat": "mutuals"}'::jsonb
    check (jsonb_typeof(privacy) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_username_lower_key on public.profiles (lower(username));

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: baca punya sendiri"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "profiles: ubah punya sendiri"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Kolom yang boleh diubah client. verified, is_adult, source cuma lewat server.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, region, locale, time_zone, signature_color, privacy) on public.profiles to authenticated;

-- Profil dibuat otomatis waktu user daftar lewat Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- films: cache katalog TMDB (data publik). Cuma server (service role) yang nulis.
-- ---------------------------------------------------------------------------

create table public.films (
  tmdb_id integer primary key check (tmdb_id > 0),
  title text not null,
  year smallint check (year between 1870 and 2100),
  original_title text,
  original_language text,
  poster_path text,
  vote_count integer check (vote_count >= 0),
  genre_ids integer[] not null default '{}',
  updated_at timestamptz not null default now()
);

create trigger films_set_updated_at
before update on public.films
for each row execute function public.set_updated_at();

alter table public.films enable row level security;

create policy "films: semua boleh baca"
on public.films for select to anon, authenticated
using (true);

revoke all on public.films from anon, authenticated;
grant select on public.films to anon, authenticated;

-- ---------------------------------------------------------------------------
-- watches: film yang ditonton/dirating user. Cuma pemiliknya yang bisa baca & tulis.
-- Isinya cuma film_id + rating + tanggal (+ like), sesuai aturan data di CLAUDE.md.
-- ---------------------------------------------------------------------------

create table public.watches (
  user_id uuid not null references public.profiles (id) on delete cascade,
  tmdb_id integer not null references public.films (tmdb_id),
  letterboxd_title text check (char_length(letterboxd_title) <= 300),
  rating numeric(2, 1) check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  liked boolean not null default false,
  watched_on date,
  watch_count integer not null default 1 check (watch_count between 1 and 10000),
  source text not null check (source in ('rss', 'zip')),
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create index watches_tmdb_id_idx on public.watches (tmdb_id);

create trigger watches_set_updated_at
before update on public.watches
for each row execute function public.set_updated_at();

alter table public.watches enable row level security;

create policy "watches: baca punya sendiri"
on public.watches for select to authenticated
using (user_id = (select auth.uid()));

create policy "watches: tambah punya sendiri"
on public.watches for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "watches: ubah punya sendiri"
on public.watches for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "watches: hapus punya sendiri"
on public.watches for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.watches from anon, authenticated;
grant select, insert, update, delete on public.watches to authenticated;

-- ---------------------------------------------------------------------------
-- film_matches: cache pencocokan judul+tahun Letterboxd -> TMDB.
-- status: matched (film, tmdb_id terisi), tv (serial TV di katalog Letterboxd, tv_id terisi,
-- belum dihitung sebagai film), needs_review (nggak yakin, "perlu dicek").
-- Nggak ada policy = client (anon/authenticated) nggak bisa akses sama sekali.
-- ---------------------------------------------------------------------------

create table public.film_matches (
  title_key text not null check (char_length(title_key) between 1 and 300),
  year smallint not null default 0, -- 0 = tahun nggak diketahui
  tmdb_id integer references public.films (tmdb_id),
  tv_id integer check (tv_id > 0), -- ID serial TV di TMDB (namespace beda dari film)
  status text not null check (status in ('matched', 'tv', 'needs_review')),
  score real,
  updated_at timestamptz not null default now(),
  primary key (title_key, year),
  check ((status = 'matched') = (tmdb_id is not null)),
  check ((status = 'tv') = (tv_id is not null))
);

create trigger film_matches_set_updated_at
before update on public.film_matches
for each row execute function public.set_updated_at();

alter table public.film_matches enable row level security;

revoke all on public.film_matches from anon, authenticated;
