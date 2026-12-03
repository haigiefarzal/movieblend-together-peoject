import type { EngineProfile, FilmCatalog, FilmFeatures } from './types';

/** Bobot tiap jenis fitur (docs/engine.md). */
export const FEATURE_WEIGHTS = {
  genre: 1,
  director: 1.5,
  decade: 0.5,
  country: 0.5,
  lang: 0.5,
  keyword: 0.25,
  company: 0.25,
} as const;

export type SparseVector = Map<string, number>;

/** Vektor fitur satu film (sparse). */
export function filmVector(film: FilmFeatures): SparseVector {
  const v: SparseVector = new Map();
  const add = (key: string, w: number) => v.set(key, (v.get(key) ?? 0) + w);
  for (const g of film.genreIds) add(`genre:${g}`, FEATURE_WEIGHTS.genre);
  for (const d of film.directorIds) add(`director:${d}`, FEATURE_WEIGHTS.director);
  if (film.year) add(`decade:${Math.floor(film.year / 10) * 10}`, FEATURE_WEIGHTS.decade);
  for (const c of film.countryCodes) add(`country:${c}`, FEATURE_WEIGHTS.country);
  if (film.language) add(`lang:${film.language}`, FEATURE_WEIGHTS.lang);
  for (const k of film.keywordIds) add(`keyword:${k}`, FEATURE_WEIGHTS.keyword);
  for (const c of film.companyIds) add(`company:${c}`, FEATURE_WEIGHTS.company);
  return v;
}

export const WATCHED_BASE = 0.3;
export const LIKED_BONUS = 0.5;

export function meanRating(profile: EngineProfile): number | null {
  const rated = profile.watches.filter((w) => w.rating !== undefined);
  if (!rated.length) return null;
  return rated.reduce((s, w) => s + (w.rating as number), 0) / rated.length;
}

/** Bobot satu tontonan: rating relatif + minat (ditonton) + bonus like. */
export function watchWeight(rating: number | undefined, liked: boolean | undefined, mean: number | null): number {
  const relative = rating !== undefined && mean !== null ? rating - mean : 0;
  return relative + WATCHED_BASE + (liked ? LIKED_BONUS : 0);
}

/** DNA selera: Σ bobot tontonan × vektor film. */
export function tasteVector(profile: EngineProfile, catalog: FilmCatalog): SparseVector {
  const mean = meanRating(profile);
  const out: SparseVector = new Map();
  for (const w of profile.watches) {
    const film = catalog.get(w.tmdbId);
    if (!film) continue;
    const weight = watchWeight(w.rating, w.liked, mean);
    if (weight === 0) continue;
    for (const [k, x] of filmVector(film)) out.set(k, (out.get(k) ?? 0) + weight * x);
  }
  return out;
}

export function norm(v: SparseVector): number {
  let s = 0;
  for (const x of v.values()) s += x * x;
  return Math.sqrt(s);
}

export function dot(a: SparseVector, b: SparseVector): number {
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  let s = 0;
  for (const [k, x] of small) {
    const y = big.get(k);
    if (y !== undefined) s += x * y;
  }
  return s;
}

/** Cosine -1..1; vektor nol → 0. */
export function cosine(a: SparseVector, b: SparseVector): number {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return 0;
  return Math.max(-1, Math.min(1, dot(a, b) / (na * nb)));
}
