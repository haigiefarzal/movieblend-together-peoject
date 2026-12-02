import { z } from 'zod';

/**
 * Client TMDB minimal. Token dioper dari luar (server: lib/env.server.ts; skrip: process.env),
 * jadi file ini bisa dites tanpa jaringan dengan `fetchImpl` palsu.
 */
export const TMDB_API = 'https://api.themoviedb.org/3';

export const tmdbMovie = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  original_title: z.string().optional(),
  release_date: z.string().optional().nullable(),
  poster_path: z.string().nullable().optional(),
  vote_count: z.number().int().nonnegative().optional(),
  original_language: z.string().optional(),
  genre_ids: z.array(z.number().int()).optional(),
});
export type TmdbMovie = z.infer<typeof tmdbMovie>;

const searchResponse = z.object({ results: z.array(tmdbMovie) });

const tmdbTv = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  original_name: z.string().optional(),
  first_air_date: z.string().optional().nullable(),
  poster_path: z.string().nullable().optional(),
  vote_count: z.number().int().nonnegative().optional(),
  original_language: z.string().optional(),
  genre_ids: z.array(z.number().int()).optional(),
});
const searchTvResponse = z.object({ results: z.array(tmdbTv) });
const altTitlesResponse = z.object({ titles: z.array(z.object({ title: z.string() })).default([]) });

export class TmdbError extends Error {
  constructor(public readonly status: number) {
    super(`TMDB ${status}`);
    this.name = 'TmdbError';
  }
}

export interface TmdbClientOptions {
  token: string;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface SearchParams {
  query: string;
  /** Filter tahun rilis utama. */
  primaryReleaseYear?: number;
  /** Filter tahun rilis mana pun (lebih longgar). */
  year?: number;
}

export interface TvSearchParams {
  query: string;
  firstAirDateYear?: number;
}

export function createTmdbClient({ token, fetchImpl = fetch, maxRetries = 3, sleep = defaultSleep }: TmdbClientOptions) {
  async function get(path: string, params: Record<string, string>): Promise<unknown> {
    const url = new URL(TMDB_API + path);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    for (let attempt = 0; ; attempt++) {
      const res = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return res.json();
      // 429 = kena rate limit TMDB: tunggu sesuai Retry-After lalu coba lagi.
      if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
        const retryAfter = Number(res.headers.get('retry-after'));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt);
        continue;
      }
      throw new TmdbError(res.status);
    }
  }

  return {
    async searchMovie({ query, primaryReleaseYear, year }: SearchParams): Promise<TmdbMovie[]> {
      const params: Record<string, string> = { query, include_adult: 'false', language: 'en-US', page: '1' };
      if (primaryReleaseYear) params.primary_release_year = String(primaryReleaseYear);
      if (year) params.year = String(year);
      return searchResponse.parse(await get('/search/movie', params)).results;
    },

    /** Cari serial TV. Hasilnya dibentuk sama kayak film (title, release_date) biar bisa diskor dengan fungsi yang sama. */
    async searchTv({ query, firstAirDateYear }: TvSearchParams): Promise<TmdbMovie[]> {
      const params: Record<string, string> = { query, include_adult: 'false', language: 'en-US', page: '1' };
      if (firstAirDateYear) params.first_air_date_year = String(firstAirDateYear);
      return searchTvResponse.parse(await get('/search/tv', params)).results.map((tv) => ({
        id: tv.id,
        title: tv.name,
        original_title: tv.original_name,
        release_date: tv.first_air_date,
        poster_path: tv.poster_path,
        vote_count: tv.vote_count,
        original_language: tv.original_language,
        genre_ids: tv.genre_ids,
      }));
    },

    /** Judul alternatif film (mis. judul rilisan AS yang beda dari judul utama TMDB). */
    async alternativeTitles(movieId: number): Promise<string[]> {
      return altTitlesResponse.parse(await get(`/movie/${movieId}/alternative_titles`, {})).titles.map((t) => t.title);
    },
  };
}

export type TmdbClient = ReturnType<typeof createTmdbClient>;

function defaultSleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function releaseYear(movie: Pick<TmdbMovie, 'release_date'>): number | null {
  const y = Number.parseInt((movie.release_date ?? '').slice(0, 4), 10);
  return Number.isInteger(y) && y > 0 ? y : null;
}
