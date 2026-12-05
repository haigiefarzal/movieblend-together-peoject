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
  vote_average: z.number().min(0).max(10).optional(),
  original_language: z.string().optional(),
  genre_ids: z.array(z.number().int()).optional(),
});
export type TmdbMovie = z.infer<typeof tmdbMovie>;

const pagedMovies = z.object({ results: z.array(tmdbMovie), total_pages: z.number().int().optional() });

const releaseDatesResponse = z.object({
  results: z.array(
    z.object({
      iso_3166_1: z.string(),
      release_dates: z.array(z.object({ release_date: z.string(), type: z.number().int() })),
    }),
  ),
});
export type TmdbReleaseDates = z.infer<typeof releaseDatesResponse>['results'];

const provider = z.object({ provider_name: z.string(), provider_id: z.number().int() });
const watchProvidersResponse = z.object({
  results: z.record(
    z.string(),
    z.object({
      link: z.string().optional(),
      flatrate: z.array(provider).optional(),
      free: z.array(provider).optional(),
      ads: z.array(provider).optional(),
    }),
  ),
});
export type TmdbWatchProviders = z.infer<typeof watchProvidersResponse>['results'];

export interface DiscoverParams {
  withGenres?: number[]; // OR (dipisah |)
  withCrew?: number[]; // OR
  minVotes?: number;
  page?: number;
}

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

export const tmdbMovieDetails = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  adult: z.boolean().optional(),
  original_title: z.string().optional(),
  original_language: z.string().optional(),
  overview: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  vote_count: z.number().int().nonnegative().optional(),
  vote_average: z.number().min(0).max(10).optional(),
  runtime: z.number().int().nullable().optional(),
  genres: z.array(z.object({ id: z.number().int() })).default([]),
  production_countries: z.array(z.object({ iso_3166_1: z.string() })).default([]),
  production_companies: z.array(z.object({ id: z.number().int() })).default([]),
  belongs_to_collection: z.object({ id: z.number().int() }).nullable().optional(),
  credits: z
    .object({ crew: z.array(z.object({ id: z.number().int(), name: z.string(), job: z.string().optional() })).default([]) })
    .default({ crew: [] }),
  keywords: z.object({ keywords: z.array(z.object({ id: z.number().int() })).default([]) }).default({ keywords: [] }),
});
export type TmdbMovieDetails = z.infer<typeof tmdbMovieDetails>;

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

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/**
 * Umur cache per jenis data (detik). Di server Next, fetch disimpan di Data Cache (di Vercel: dibagi semua fungsi),
 * jadi rak blend kedua dari film yang sama nggak nembak TMDB lagi. Next cuma nyimpen respons 200.
 * Di luar Next (skrip tsx, test) opsi ini diabaikan.
 */
export const TMDB_CACHE_SECONDS = {
  search: 7 * DAY,
  details: 7 * DAY,
  recommendations: 7 * DAY,
  discover: DAY,
  upcoming: 6 * HOUR,
  releaseDates: DAY,
  watchProviders: DAY,
  alternativeTitles: 30 * DAY,
} as const;

type CacheKind = keyof typeof TMDB_CACHE_SECONDS;

export function createTmdbClient({ token, fetchImpl = fetch, maxRetries = 3, sleep = defaultSleep }: TmdbClientOptions) {
  async function get(path: string, params: Record<string, string>, kind: CacheKind): Promise<unknown> {
    const url = new URL(TMDB_API + path);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    for (let attempt = 0; ; attempt++) {
      const res = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
        cache: 'force-cache',
        next: { revalidate: TMDB_CACHE_SECONDS[kind] },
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
      return searchResponse.parse(await get('/search/movie', params, 'search')).results;
    },

    /** Cari serial TV. Hasilnya dibentuk sama kayak film (title, release_date) biar bisa diskor dengan fungsi yang sama. */
    async searchTv({ query, firstAirDateYear }: TvSearchParams): Promise<TmdbMovie[]> {
      const params: Record<string, string> = { query, include_adult: 'false', language: 'en-US', page: '1' };
      if (firstAirDateYear) params.first_air_date_year = String(firstAirDateYear);
      return searchTvResponse.parse(await get('/search/tv', params, 'search')).results.map((tv) => ({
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

    /** Detail film + kru + keyword dalam satu request (buat DNA selera & persona). */
    async movieDetails(movieId: number, language = 'en-US'): Promise<TmdbMovieDetails> {
      return tmdbMovieDetails.parse(
        await get(`/movie/${movieId}`, { language, append_to_response: 'credits,keywords' }, 'details'),
      );
    },

    /** Rekomendasi TMDB buat satu film (halaman 1, ~20 film). */
    async recommendations(movieId: number): Promise<TmdbMovie[]> {
      return pagedMovies.parse(await get(`/movie/${movieId}/recommendations`, { language: 'en-US', page: '1' }, 'recommendations')).results;
    },

    /** Discover: film populer dari genre/sutradara tertentu. */
    async discover({ withGenres, withCrew, minVotes = 200, page = 1 }: DiscoverParams): Promise<TmdbMovie[]> {
      const params: Record<string, string> = {
        language: 'en-US',
        include_adult: 'false',
        sort_by: 'vote_count.desc',
        'vote_count.gte': String(minVotes),
        page: String(page),
      };
      if (withGenres?.length) params.with_genres = withGenres.join('|');
      if (withCrew?.length) params.with_crew = withCrew.join('|');
      return pagedMovies.parse(await get('/discover/movie', params, 'discover')).results;
    },

    /** Film yang segera tayang di satu negara (ISO 3166-1). */
    async upcoming(region: string, page = 1): Promise<TmdbMovie[]> {
      return pagedMovies.parse(await get('/movie/upcoming', { language: 'en-US', region, page: String(page) }, 'upcoming')).results;
    },

    async releaseDates(movieId: number): Promise<TmdbReleaseDates> {
      return releaseDatesResponse.parse(await get(`/movie/${movieId}/release_dates`, {}, 'releaseDates')).results;
    },

    /** Platform streaming per negara. Sumber data: JustWatch (wajib dikasih atribusi di UI). */
    async watchProviders(movieId: number): Promise<TmdbWatchProviders> {
      return watchProvidersResponse.parse(await get(`/movie/${movieId}/watch/providers`, {}, 'watchProviders')).results;
    },

    /** Judul alternatif film (mis. judul rilisan AS yang beda dari judul utama TMDB). */
    async alternativeTitles(movieId: number): Promise<string[]> {
      return altTitlesResponse.parse(await get(`/movie/${movieId}/alternative_titles`, {}, 'alternativeTitles')).titles.map((t) => t.title);
    },
  };
}

export type TmdbClient = ReturnType<typeof createTmdbClient>;

function defaultSleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function releaseYear(movie: Pick<TmdbMovie, 'release_date'>): number | null {
  const y = Number.parseInt((movie.release_date ?? '').slice(0, 4), 10);
  // Sama dengan constraint films.year (1870..2100): tanggal placeholder TMDB (mis. 2115) jadi "nggak diketahui",
  // bukan bikin upsert satu batch gagal (503 di import / Setuju).
  return Number.isInteger(y) && y >= 1870 && y <= 2100 ? y : null;
}
