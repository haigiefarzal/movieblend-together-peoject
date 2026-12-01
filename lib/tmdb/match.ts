import { mapLimit } from '@/lib/util/pool';
import { releaseYear, type SearchParams, type TmdbMovie } from './client';

/**
 * Cocokin judul + tahun dari Letterboxd ke TMDB ID.
 * Letterboxd sendiri bersumber dari TMDB, jadi judul (en) + tahun biasanya persis sama.
 * Yang nggak yakin masuk `needs_review` ("perlu dicek"), bukan ditebak.
 */

export interface MatchQuery {
  name: string;
  year: number | null;
}

export type MatchResult =
  | { name: string; year: number | null; status: 'matched'; tmdbId: number; score: number; movie?: TmdbMovie }
  | { name: string; year: number | null; status: 'needs_review'; tmdbId: null; score: number | null };

export const MATCH_THRESHOLD = 0.85;

/** Kunci cache: NFKD, tanpa diakritik, huruf kecil, & -> and, tanda baca dibuang. */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const ARTICLE = /^(the|a|an) /;

function titleSimilarity(a: string, b: string): number {
  const x = normalizeTitle(a);
  const y = normalizeTitle(b);
  if (!x || !y) return 0;
  if (x === y || x.replace(ARTICLE, '') === y.replace(ARTICLE, '')) return 1;
  // Dice coefficient atas kata: tahan beda subjudul / urutan kecil.
  const xs = x.split(' ');
  const ys = new Set(y.split(' '));
  const shared = xs.filter((w) => ys.has(w)).length;
  return (2 * shared) / (xs.length + ys.size);
}

function yearScore(wanted: number | null, actual: number | null): number {
  if (wanted === null) return 0.5;
  if (actual === null) return 0.3;
  const diff = Math.abs(wanted - actual);
  return diff === 0 ? 1 : diff === 1 ? 0.6 : 0;
}

/** Skor 0..1: 70% judul (title atau original_title), 30% tahun. */
export function scoreCandidate(query: MatchQuery, movie: TmdbMovie): number {
  const title = Math.max(
    titleSimilarity(query.name, movie.title),
    movie.original_title ? titleSimilarity(query.name, movie.original_title) : 0,
  );
  return 0.7 * title + 0.3 * yearScore(query.year, releaseYear(movie));
}

function best(query: MatchQuery, movies: readonly TmdbMovie[]): { movie: TmdbMovie; score: number } | null {
  let top: { movie: TmdbMovie; score: number } | null = null;
  for (const movie of movies) {
    const score = scoreCandidate(query, movie);
    // Seri: pilih yang vote-nya lebih banyak (lebih mungkin film yang dimaksud).
    if (!top || score > top.score + 1e-9 || (Math.abs(score - top.score) <= 1e-9 && (movie.vote_count ?? 0) > (top.movie.vote_count ?? 0))) {
      top = { movie, score };
    }
  }
  return top;
}

export type SearchFn = (params: SearchParams) => Promise<TmdbMovie[]>;

/** Satu judul: tahun rilis utama dulu, lalu tahun mana pun, lalu tanpa tahun. */
export async function matchOne(query: MatchQuery, search: SearchFn): Promise<MatchResult> {
  const attempts: SearchParams[] = query.year
    ? [{ query: query.name, primaryReleaseYear: query.year }, { query: query.name, year: query.year }, { query: query.name }]
    : [{ query: query.name }];

  let top: { movie: TmdbMovie; score: number } | null = null;
  for (const params of attempts) {
    const found = best(query, await search(params));
    if (found && (!top || found.score > top.score)) top = found;
    if (top && top.score >= MATCH_THRESHOLD) break;
  }

  if (top && top.score >= MATCH_THRESHOLD) {
    return { name: query.name, year: query.year, status: 'matched', tmdbId: top.movie.id, score: round(top.score), movie: top.movie };
  }
  return { name: query.name, year: query.year, status: 'needs_review', tmdbId: null, score: top ? round(top.score) : null };
}

export interface MatchCache {
  get(keys: { titleKey: string; year: number }[]): Promise<Map<string, { tmdbId: number | null; status: MatchResult['status']; score: number | null }>>;
  set(results: { titleKey: string; year: number; result: MatchResult }[]): Promise<void>;
}

export const cacheKey = (titleKey: string, year: number) => `${titleKey}\u0000${year}`;

/**
 * Cocokin banyak judul sekaligus: cek cache dulu, sisanya ke TMDB (konkurensi dibatasi), lalu simpan ke cache.
 * Judul duplikat (judul+tahun sama) cuma dicari sekali.
 */
export async function matchFilms(
  queries: readonly MatchQuery[],
  deps: { search: SearchFn; cache?: MatchCache; concurrency?: number },
): Promise<MatchResult[]> {
  const keyed = queries.map((q) => ({ q, titleKey: normalizeTitle(q.name), year: q.year ?? 0 }));
  const cached = deps.cache ? await deps.cache.get(keyed.map(({ titleKey, year }) => ({ titleKey, year }))) : new Map();

  const pending = new Map<string, (typeof keyed)[number]>();
  for (const k of keyed) {
    const key = cacheKey(k.titleKey, k.year);
    if (!cached.has(key) && !pending.has(key) && k.titleKey) pending.set(key, k);
  }

  const fresh = new Map<string, MatchResult>();
  const looked = await mapLimit([...pending.values()], deps.concurrency ?? 4, async (k) => ({
    k,
    result: await matchOne(k.q, deps.search),
  }));
  for (const { k, result } of looked) fresh.set(cacheKey(k.titleKey, k.year), result);
  if (deps.cache && looked.length) {
    await deps.cache.set(looked.map(({ k, result }) => ({ titleKey: k.titleKey, year: k.year, result })));
  }

  return keyed.map(({ q, titleKey, year }) => {
    const key = cacheKey(titleKey, year);
    const hit = fresh.get(key);
    if (hit) return { ...hit, name: q.name, year: q.year };
    const c = cached.get(key);
    if (c?.status === 'matched' && c.tmdbId) {
      return { name: q.name, year: q.year, status: 'matched', tmdbId: c.tmdbId, score: c.score ?? 1 };
    }
    return { name: q.name, year: q.year, status: 'needs_review', tmdbId: null, score: c?.score ?? null };
  });
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
