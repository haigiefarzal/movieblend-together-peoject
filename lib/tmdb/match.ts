import { mapLimit } from '@/lib/util/pool';
import { releaseYear, type SearchParams, type TmdbMovie, type TvSearchParams } from './client';

/**
 * Cocokin judul + tahun dari Letterboxd ke TMDB ID film.
 * Letterboxd bersumber dari TMDB, jadi judul (en) + tahun biasanya persis sama. Tapi katalog Letterboxd
 * juga punya sebagian serial TV (anime, drama) yang di TMDB ada di katalog TV, bukan film:
 * itu ditandai `tv` dan nggak dihitung sebagai film. Yang nggak yakin masuk `needs_review`, bukan ditebak.
 */

export interface MatchQuery {
  name: string;
  year: number | null;
}

export type MatchResult =
  | { name: string; year: number | null; status: 'matched'; tmdbId: number; tvId: null; score: number; movie?: TmdbMovie }
  | { name: string; year: number | null; status: 'tv'; tmdbId: null; tvId: number; score: number }
  | { name: string; year: number | null; status: 'needs_review'; tmdbId: null; tvId: null; score: number | null };

export type MatchStatus = MatchResult['status'];

export const MATCH_THRESHOLD = 0.85;
/** Selisih skor yang dianggap seri antara kandidat film dan serial TV. */
const TIE = 0.05;
/** Film yang skornya di bawah 1 atau vote-nya di bawah ini dicek juga ke katalog TV. */
const TV_CHECK_VOTES = 200;
const ALT_TITLE_CANDIDATES = 3;

/**
 * Bentuk kanonik judul dari input user: huruf/angka "dandanan" (𝐏𝐚𝐫𝐚𝐬𝐢𝐭𝐞, ｆｕｌｌｗｉｄｔｈ, Ⓒⓘⓡⓒⓛⓔⓓ, ligatur) dilipat
 * jadi huruf biasa lewat NFKC per karakter,
 * karakter tak kelihatan (variation selector, zero-width, CGJ) dibuang, spasi dirapikan.
 * Kunci cache DAN query ke TMDB sama-sama dari bentuk ini, jadi satu kunci = satu pencarian.
 */
export function canonicalTitle(title: string): string {
  return Array.from(title.normalize('NFC'), (ch) => {
    // Angka khusus (½, ², ③) dibiarin: NFKC bikin "8½" jadi "81⁄2" dan TMDB nggak nemu.
    if (/\p{No}/u.test(ch)) return ch;
    const folded = ch.normalize('NFKC');
    return folded !== ch && /^[\p{L}\p{N}]+$/u.test(folded) ? folded : ch;
  })
    .join('')
    .replace(/[\u034F\u00AD\u200B-\u200F\u2060-\u2064\uFE00-\uFE0F\uFEFF]|[\u{E0100}-\u{E01EF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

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

/** Skor 0..1: 70% judul (title, original_title, atau judul alternatif), 30% tahun. */
export function scoreCandidate(query: MatchQuery, movie: TmdbMovie, alternativeTitles: readonly string[] = []): number {
  const titles = [movie.title, movie.original_title, ...alternativeTitles].filter((t): t is string => Boolean(t));
  const title = Math.max(...titles.map((t) => titleSimilarity(query.name, t)));
  return 0.7 * title + 0.3 * yearScore(query.year, releaseYear(movie));
}

type Scored = { movie: TmdbMovie; score: number };

function better(a: Scored | null, b: Scored): boolean {
  if (!a) return true;
  if (b.score > a.score + 1e-9) return true;
  // Seri: pilih yang vote-nya lebih banyak (lebih mungkin yang dimaksud).
  return Math.abs(b.score - a.score) <= 1e-9 && (b.movie.vote_count ?? 0) > (a.movie.vote_count ?? 0);
}

function best(query: MatchQuery, movies: Iterable<TmdbMovie>): Scored | null {
  let top: Scored | null = null;
  for (const movie of movies) {
    const scored = { movie, score: scoreCandidate(query, movie) };
    if (better(top, scored)) top = scored;
  }
  return top;
}

export type SearchFn = (params: SearchParams) => Promise<TmdbMovie[]>;

export interface MatchDeps {
  search: SearchFn;
  /** Opsional: cari serial TV buat ngenalin entri Letterboxd yang sebenarnya serial. */
  searchTv?: (params: TvSearchParams) => Promise<TmdbMovie[]>;
  /** Opsional: judul alternatif film (judul rilisan negara lain). */
  alternativeTitles?: (movieId: number) => Promise<string[]>;
}

async function bestMovie(query: MatchQuery, deps: MatchDeps): Promise<Scored | null> {
  const attempts: SearchParams[] = query.year
    ? [{ query: query.name, primaryReleaseYear: query.year }, { query: query.name, year: query.year }, { query: query.name }]
    : [{ query: query.name }];

  const seen = new Map<number, TmdbMovie>();
  let top: Scored | null = null;
  for (const params of attempts) {
    const found = await deps.search(params);
    for (const m of found) seen.set(m.id, m);
    const candidate = best(query, found);
    if (candidate && better(top, candidate)) top = candidate;
    if (top && top.score >= MATCH_THRESHOLD) return top;
  }

  // Judulnya nggak pas: cek judul alternatif kandidat yang tahunnya pas (mis. "The Secret World of Arrietty" = "Arrietty").
  if (deps.alternativeTitles && query.year) {
    const sameYear = [...seen.values()]
      .filter((m) => yearScore(query.year, releaseYear(m)) >= 0.6)
      .sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
      .slice(0, ALT_TITLE_CANDIDATES);
    for (const movie of sameYear) {
      const scored = { movie, score: scoreCandidate(query, movie, await deps.alternativeTitles(movie.id)) };
      if (better(top, scored)) top = scored;
    }
  }
  return top;
}

async function bestTv(query: MatchQuery, deps: MatchDeps): Promise<Scored | null> {
  if (!deps.searchTv) return null;
  let top = best(query, await deps.searchTv({ query: query.name, firstAirDateYear: query.year ?? undefined }));
  if ((!top || top.score < MATCH_THRESHOLD) && query.year) {
    const loose = best(query, await deps.searchTv({ query: query.name }));
    if (loose && better(top, loose)) top = loose;
  }
  return top;
}

/** Satu judul: film dulu (3 tahap + judul alternatif), lalu cek serial TV kalau hasil filmnya meragukan. */
export async function matchOne(query: MatchQuery, deps: MatchDeps | SearchFn): Promise<MatchResult> {
  const d: MatchDeps = typeof deps === 'function' ? { search: deps } : deps;
  const base = { name: query.name, year: query.year };
  const movie = await bestMovie(query, d);

  const doubtful = !movie || movie.score < 1 || (movie.movie.vote_count ?? 0) < TV_CHECK_VOTES;
  const tv = doubtful ? await bestTv(query, d) : null;

  if (tv && tv.score >= MATCH_THRESHOLD) {
    const movieScore = movie?.score ?? 0;
    const tvWins =
      movieScore < MATCH_THRESHOLD ||
      tv.score > movieScore + TIE ||
      (Math.abs(tv.score - movieScore) <= TIE && (tv.movie.vote_count ?? 0) > (movie?.movie.vote_count ?? 0));
    if (tvWins) return { ...base, status: 'tv', tmdbId: null, tvId: tv.movie.id, score: round(tv.score) };
  }

  if (movie && movie.score >= MATCH_THRESHOLD) {
    return { ...base, status: 'matched', tmdbId: movie.movie.id, tvId: null, score: round(movie.score), movie: movie.movie };
  }
  return { ...base, status: 'needs_review', tmdbId: null, tvId: null, score: movie ? round(movie.score) : null };
}

export interface CachedMatch {
  tmdbId: number | null;
  tvId: number | null;
  status: MatchStatus;
  score: number | null;
}

export interface MatchCache {
  get(keys: { titleKey: string; year: number }[]): Promise<Map<string, CachedMatch>>;
  set(results: { titleKey: string; year: number; result: MatchResult }[]): Promise<void>;
}

export const cacheKey = (titleKey: string, year: number) => `${titleKey}\u0000${year}`;

function fromCache(base: MatchQuery, c: CachedMatch | undefined): MatchResult {
  if (c?.status === 'matched' && c.tmdbId) {
    return { ...base, status: 'matched', tmdbId: c.tmdbId, tvId: null, score: c.score ?? 1 };
  }
  if (c?.status === 'tv' && c.tvId) return { ...base, status: 'tv', tmdbId: null, tvId: c.tvId, score: c.score ?? 1 };
  return { ...base, status: 'needs_review', tmdbId: null, tvId: null, score: c?.score ?? null };
}

/**
 * Cocokin banyak judul sekaligus: cek cache dulu, sisanya ke TMDB (konkurensi dibatasi), lalu simpan ke cache.
 * Judul duplikat (judul+tahun sama) cuma dicari sekali.
 */
export async function matchFilms(
  queries: readonly MatchQuery[],
  deps: MatchDeps & { cache?: MatchCache; concurrency?: number },
): Promise<MatchResult[]> {
  const keyed = queries.map((q) => {
    const canonical = canonicalTitle(q.name);
    return { q, search: { name: canonical, year: q.year }, titleKey: normalizeTitle(canonical), year: q.year ?? 0 };
  });
  const cached = deps.cache ? await deps.cache.get(keyed.map(({ titleKey, year }) => ({ titleKey, year }))) : new Map<string, CachedMatch>();

  // "Perlu dicek" nggak pernah dianggap jawaban final: dicari ulang tiap kali (dan nggak disimpan, lihat di bawah).
  const pending = new Map<string, (typeof keyed)[number]>();
  for (const k of keyed) {
    const key = cacheKey(k.titleKey, k.year);
    const hit = cached.get(key);
    if ((!hit || hit.status === 'needs_review') && !pending.has(key) && k.titleKey) pending.set(key, k);
  }

  const fresh = new Map<string, MatchResult>();
  const looked = await mapLimit([...pending.values()], deps.concurrency ?? 4, async (k) => ({
    k,
    result: await matchOne(k.search, deps),
  }));
  for (const { k, result } of looked) fresh.set(cacheKey(k.titleKey, k.year), result);
  // Cache dipakai bareng semua user: cuma hasil pasti (film / serial TV) yang disimpan. Hasil "perlu dicek"
  // nggak disimpan, biar input aneh dari satu user nggak bisa bikin film itu gagal dicocokkan buat user lain.
  const confident = looked.filter(({ result }) => result.status !== 'needs_review');
  if (deps.cache && confident.length) {
    await deps.cache.set(confident.map(({ k, result }) => ({ titleKey: k.titleKey, year: k.year, result })));
  }

  return keyed.map(({ q, titleKey, year }) => {
    const key = cacheKey(titleKey, year);
    const hit = fresh.get(key);
    return hit ? { ...hit, name: q.name, year: q.year } : fromCache({ name: q.name, year: q.year }, cached.get(key));
  });
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
