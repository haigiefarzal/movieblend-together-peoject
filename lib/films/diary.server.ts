import 'server-only';
import { cache } from 'react';
import { logError } from '@/lib/ops/log.server';
import { filmTexts, tmdbLocale } from '@/lib/recs/texts.server';
import { createClient } from '@/lib/supabase/server';
import { chunk } from '@/lib/util/pool';
import type { DiaryFilm } from './diary';

/**
 * Film Saya, sisi server. Semua dibaca pakai SESI USER (RLS `watches`: cuma baris sendiri), jadi walau ada bug di
 * pemanggil, yang kebaca cuma tontonan milik dia. Katalog `films` memang publik.
 */

const WATCH_COLUMNS = 'tmdb_id, letterboxd_title, rating, liked, watched_on, watch_count, updated_at';
/** Sama dengan batas import (docs/security.md: 20.000 tontonan per akun). */
const MAX_WATCHES = 20_000;

type WatchRow = {
  tmdb_id: number;
  letterboxd_title: string | null;
  rating: number | string | null;
  liked: boolean;
  watched_on: string | null;
  watch_count: number;
  updated_at: string;
};
type CatalogRow = { title: string; year: number | null; poster_path: string | null };

function toDiaryFilm(w: WatchRow, film: CatalogRow | undefined): DiaryFilm {
  return {
    tmdbId: w.tmdb_id,
    title: w.letterboxd_title || film?.title || `#${w.tmdb_id}`,
    year: film?.year ?? null,
    posterPath: film?.poster_path ?? null,
    rating: w.rating === null ? null : Number(w.rating),
    liked: w.liked,
    watchedOn: w.watched_on,
    watchCount: w.watch_count,
    addedAt: w.updated_at,
  };
}

async function catalogOf(supabase: Awaited<ReturnType<typeof createClient>>, ids: readonly number[]) {
  const out = new Map<number, CatalogRow>();
  for (const part of chunk([...new Set(ids)], 500)) {
    const { data, error } = await supabase.from('films').select('tmdb_id, title, year, poster_path').in('tmdb_id', part);
    if (error) throw error;
    for (const f of data ?? []) out.set(f.tmdb_id, f);
  }
  return out;
}

/** Semua tontonan sendiri (belum diurut). Sekali per request. */
export const diaryFilms = cache(async (userId: string): Promise<DiaryFilm[]> => {
  const supabase = await createClient();
  const rows: WatchRow[] = [];
  for (let from = 0; from < MAX_WATCHES; from += 1000) {
    const { data, error } = await supabase.from('watches').select(WATCH_COLUMNS).eq('user_id', userId).order('tmdb_id').range(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as WatchRow[]));
    if ((data ?? []).length < 1000) break;
  }
  const catalog = await catalogOf(supabase, rows.map((w) => w.tmdb_id));
  return rows.map((w) => toDiaryFilm(w, catalog.get(w.tmdb_id)));
});

/** Beberapa tontonan terakhir yang ada posternya (kartu Beranda). Ringan: nggak baca seluruh diary. */
export async function recentDiary(userId: string, limit = 8): Promise<DiaryFilm[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('watches')
    .select(WATCH_COLUMNS)
    .eq('user_id', userId)
    .order('watched_on', { ascending: false, nullsFirst: false })
    .order('updated_at', { ascending: false })
    .limit(limit * 2);
  if (error) throw error;
  const rows = (data ?? []) as WatchRow[];
  const catalog = await catalogOf(supabase, rows.map((w) => w.tmdb_id));
  return rows
    .map((w) => toDiaryFilm(w, catalog.get(w.tmdb_id)))
    .filter((f) => f.posterPath)
    .slice(0, limit);
}

export interface FilmDetail {
  tmdbId: number;
  /** Judul yang ditampilkan: judul Letterboxd kalau dia pernah log, selain itu judul TMDB en-US. */
  title: string;
  originalTitle: string | null;
  originalLanguage: string | null;
  year: number | null;
  posterPath: string | null;
  genreIds: number[];
  directors: string[];
  countries: string[];
  runtime: number | null;
  voteAverage: number | null;
  voteCount: number | null;
  /** Sinopsis sesuai bahasa pengguna dari TMDB, fallback en-US; null kalau belum ada. */
  overview: string | null;
  /** Tontonan sendiri; null kalau film ini belum ada di diary-nya. */
  watch: Pick<DiaryFilm, 'rating' | 'liked' | 'watchedOn' | 'watchCount'> | null;
}

/** Detail satu film dari katalog + tontonan sendiri. null kalau film nggak ada di katalog. */
export async function filmDetail(userId: string, tmdbId: number, locale: string): Promise<FilmDetail | null> {
  const supabase = await createClient();
  const [{ data: film, error }, { data: watch, error: watchError }] = await Promise.all([
    supabase
      .from('films')
      .select('tmdb_id, title, year, original_title, original_language, poster_path, genre_ids, director_names, country_codes, runtime, vote_average, vote_count')
      .eq('tmdb_id', tmdbId)
      .maybeSingle(),
    supabase.from('watches').select(WATCH_COLUMNS).eq('user_id', userId).eq('tmdb_id', tmdbId).maybeSingle(),
  ]);
  if (error ?? watchError) throw error ?? watchError;
  if (!film) return null;
  const mine = watch ? toDiaryFilm(watch as WatchRow, film) : null;
  return {
    tmdbId: film.tmdb_id,
    title: mine?.title ?? film.title,
    originalTitle: film.original_title && film.original_title !== film.title ? film.original_title : null,
    originalLanguage: film.original_language,
    year: film.year,
    posterPath: film.poster_path,
    genreIds: film.genre_ids ?? [],
    directors: film.director_names ?? [],
    countries: film.country_codes ?? [],
    runtime: film.runtime,
    voteAverage: film.vote_average,
    voteCount: film.vote_count,
    overview: await overviewOf(tmdbId, locale),
    watch: mine && { rating: mine.rating, liked: mine.liked, watchedOn: mine.watchedOn, watchCount: mine.watchCount },
  };
}

/** Sinopsis (cache `film_texts`, kosong = ambil dari TMDB). Gangguan TMDB/DB = halaman tetap jalan tanpa sinopsis. */
async function overviewOf(tmdbId: number, locale: string): Promise<string | null> {
  try {
    const wanted = tmdbLocale(locale);
    const local = (await filmTexts([tmdbId], wanted)).get(tmdbId)?.overview;
    if (local || wanted === 'en-US') return local || null;
    return (await filmTexts([tmdbId], 'en-US')).get(tmdbId)?.overview || null;
  } catch (e) {
    logError('films.overview', e);
    return null;
  }
}
