-- A2: data film yang lebih lengkap buat mesin skor (DNA selera) dan persona.
-- Diisi server dari TMDB /movie/{id}?append_to_response=credits,keywords (lib/tmdb/details.server.ts).
-- Tetap data katalog publik: policy baca films nggak berubah, nulis tetap cuma service role.

alter table public.films
  add column director_ids integer[] not null default '{}',
  add column director_names text[] not null default '{}',
  add column country_codes text[] not null default '{}',
  add column keyword_ids integer[] not null default '{}',
  add column company_ids integer[] not null default '{}',
  add column runtime smallint check (runtime between 1 and 1000),
  add column vote_average real check (vote_average between 0 and 10),
  add column enriched_at timestamptz;

create index films_enriched_at_null_idx on public.films (tmdb_id) where enriched_at is null;
