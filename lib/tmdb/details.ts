import type { FilmFeatures } from '@/lib/engine/types';
import { releaseYear, type TmdbMovieDetails } from './client';

const MAX_KEYWORDS = 15;

/** Detail TMDB → baris kolom tabel films (kolom pengayaan A2). */
export function detailsToFilmRow(d: TmdbMovieDetails) {
  const directors = d.credits.crew.filter((c) => c.job === 'Director');
  return {
    tmdb_id: d.id,
    title: d.title,
    year: releaseYear(d),
    original_title: d.original_title ?? null,
    original_language: d.original_language ?? null,
    poster_path: d.poster_path ?? null,
    vote_count: d.vote_count ?? null,
    vote_average: d.vote_average ?? null,
    runtime: d.runtime && d.runtime > 0 ? Math.min(d.runtime, 1000) : null,
    genre_ids: d.genres.map((g) => g.id),
    director_ids: directors.map((c) => c.id),
    director_names: directors.map((c) => c.name),
    country_codes: d.production_countries.map((c) => c.iso_3166_1.toUpperCase()),
    keyword_ids: d.keywords.keywords.slice(0, MAX_KEYWORDS).map((k) => k.id),
    company_ids: d.production_companies.map((c) => c.id),
    collection_id: d.belongs_to_collection?.id ?? null,
    enriched_at: new Date().toISOString(),
  };
}

type FilmRowLike = {
  tmdb_id: number;
  title: string;
  year: number | null;
  original_language: string | null;
  poster_path: string | null;
  vote_count: number | null;
  vote_average?: number | null;
  runtime?: number | null;
  genre_ids: number[];
  director_ids: number[];
  director_names: string[];
  country_codes: string[];
  keyword_ids: number[];
  company_ids: number[];
  collection_id?: number | null;
};

/** Baris tabel films → FilmFeatures buat mesin skor. */
export function rowToFeatures(row: FilmRowLike): FilmFeatures {
  return {
    tmdbId: row.tmdb_id,
    title: row.title,
    year: row.year,
    genreIds: row.genre_ids ?? [],
    directorIds: row.director_ids ?? [],
    directorNames: row.director_names ?? [],
    countryCodes: row.country_codes ?? [],
    keywordIds: row.keyword_ids ?? [],
    companyIds: row.company_ids ?? [],
    language: row.original_language,
    voteCount: row.vote_count,
    voteAverage: row.vote_average ?? null,
    posterPath: row.poster_path,
    runtime: row.runtime ?? null,
    collectionId: row.collection_id ?? null,
  };
}
