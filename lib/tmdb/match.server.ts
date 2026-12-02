import 'server-only';
import { serverEnv } from '@/lib/env.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createTmdbClient, releaseYear } from './client';
import { cacheKey, matchFilms, type CachedMatch, type MatchCache, type MatchQuery } from './match';

/**
 * Cache pencocokan di Supabase (film_matches) + upsert katalog films.
 * Pakai service role karena dua tabel ini memang nggak boleh ditulis client.
 * Yang disimpan cuma judul+tahun -> tmdb_id (data katalog), bukan data milik user.
 */
function supabaseCache(): MatchCache {
  const db = createAdminClient();
  return {
    async get(keys) {
      const out = new Map<string, CachedMatch>();
      const titles = [...new Set(keys.map((k) => k.titleKey))];
      if (!titles.length) return out;
      const { data, error } = await db.from('film_matches').select('title_key, year, tmdb_id, tv_id, status, score').in('title_key', titles);
      if (error) throw error;
      for (const row of data ?? []) {
        out.set(cacheKey(row.title_key, row.year), { tmdbId: row.tmdb_id, tvId: row.tv_id, status: row.status, score: row.score });
      }
      return out;
    },
    async set(results) {
      const films = results.flatMap(({ result }) =>
        result.status === 'matched' && result.movie
          ? [
              {
                tmdb_id: result.movie.id,
                title: result.movie.title,
                year: releaseYear(result.movie),
                original_title: result.movie.original_title ?? null,
                original_language: result.movie.original_language ?? null,
                poster_path: result.movie.poster_path ?? null,
                vote_count: result.movie.vote_count ?? null,
                genre_ids: result.movie.genre_ids ?? [],
              },
            ]
          : [],
      );
      if (films.length) {
        const { error } = await db.from('films').upsert(films, { onConflict: 'tmdb_id' });
        if (error) throw error;
      }
      const rows = results.map(({ titleKey, year, result }) => ({
        title_key: titleKey,
        year,
        tmdb_id: result.tmdbId,
        tv_id: result.tvId,
        status: result.status,
        score: result.score,
      }));
      const { error } = await db.from('film_matches').upsert(rows, { onConflict: 'title_key,year' });
      if (error) throw error;
    },
  };
}

export async function matchFilmsOnServer(queries: readonly MatchQuery[]) {
  const tmdb = createTmdbClient({ token: serverEnv('TMDB_READ_TOKEN') });
  return matchFilms(queries, {
    search: (p) => tmdb.searchMovie(p),
    searchTv: (p) => tmdb.searchTv(p),
    alternativeTitles: (id) => tmdb.alternativeTitles(id),
    cache: supabaseCache(),
    concurrency: 4,
  });
}
