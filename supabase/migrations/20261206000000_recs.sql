-- A3: data buat rak rekomendasi.
-- films.collection_id: franchise TMDB (maks 2 film per sutradara/franchise per rak).
-- film_texts: judul + sinopsis per bahasa (cache dari TMDB). Data katalog publik: baca semua, tulis server.

alter table public.films add column collection_id integer check (collection_id > 0);

create table public.film_texts (
  tmdb_id integer not null references public.films (tmdb_id) on delete cascade,
  locale text not null check (char_length(locale) between 2 and 35), -- BCP 47, mis. 'en-US', 'id-ID'
  title text not null check (char_length(title) <= 300),
  overview text check (char_length(overview) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (tmdb_id, locale)
);

create trigger film_texts_set_updated_at
before update on public.film_texts
for each row execute function public.set_updated_at();

alter table public.film_texts enable row level security;

create policy "film_texts: semua boleh baca"
on public.film_texts for select to anon, authenticated
using (true);

revoke all on public.film_texts from anon, authenticated;
grant select on public.film_texts to anon, authenticated;
