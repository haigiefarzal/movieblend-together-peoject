import type { SubScores } from '@/lib/types';
import { ENGINE_CONFIG, type EngineConfig } from './config';
import { cosine, tasteVector } from './features';
import type { EngineProfile, EngineWatch, FilmCatalog } from './types';

/** Satu baris per film (watch terakhir menang kalau dobel). */
export function byFilm(profile: EngineProfile): Map<number, EngineWatch> {
  return new Map(profile.watches.map((w) => [w.tmdbId, w]));
}

export function pearson(xs: readonly number[], ys: readonly number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += xs[i] as number;
    my += ys[i] as number;
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (xs[i] as number) - mx;
    const dy = (ys[i] as number) - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (!sxx || !syy) return 0;
  return Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
}

/** Film yang dirating dua-duanya: [tmdbId, ratingA, ratingB][] */
export function coRated(a: EngineProfile, b: EngineProfile): [number, number, number][] {
  const bm = byFilm(b);
  const out: [number, number, number][] = [];
  for (const w of byFilm(a).values()) {
    const other = bm.get(w.tmdbId);
    if (w.rating !== undefined && other?.rating !== undefined) out.push([w.tmdbId, w.rating, other.rating]);
  }
  return out;
}

/** R = 0.5 + ρ/2 · n/(n+shrink) */
export function ratingScore(a: EngineProfile, b: EngineProfile, cfg: EngineConfig = ENGINE_CONFIG) {
  const pairs = coRated(a, b);
  const n = pairs.length;
  const rho = pearson(
    pairs.map((p) => p[1]),
    pairs.map((p) => p[2]),
  );
  return { R: 0.5 + (rho / 2) * (n / (n + cfg.shrink)), n, rho };
}

/** O = Jaccard berbobot idf(f) = 1 + ln(vmax / (1 + votes)). */
export function overlapScore(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): number {
  const A = new Set(a.watches.map((w) => w.tmdbId));
  const B = new Set(b.watches.map((w) => w.tmdbId));
  const union = new Set([...A, ...B]);
  if (!union.size) return 0;
  const votes = (id: number) => Math.max(0, catalog.get(id)?.voteCount ?? 0);
  let vmax = 1;
  for (const id of union) vmax = Math.max(vmax, votes(id));
  const idf = (id: number) => 1 + Math.log(vmax / (1 + votes(id)));
  let inter = 0;
  let all = 0;
  for (const id of union) {
    const w = idf(id);
    all += w;
    if (A.has(id) && B.has(id)) inter += w;
  }
  return all ? inter / all : 0;
}

/** D = (cos(dA, dB) + 1) / 2 */
export function dnaScore(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): number {
  return (cosine(tasteVector(a, catalog), tasteVector(b, catalog)) + 1) / 2;
}

/** Bobot dinormalisasi ke sub-skor yang ada; adaptif kalau film yang dirating berdua sedikit. */
export function weightsFor(sub: SubScores, coRatedCount: number, cfg: EngineConfig = ENGINE_CONFIG) {
  const base = coRatedCount < cfg.adaptiveBelow ? cfg.adaptiveWeights : cfg.weights;
  const present = { R: base.R, O: base.O, D: base.D, V: sub.V === undefined ? 0 : base.V };
  const total = present.R + present.O + present.D + present.V;
  return { R: present.R / total, O: present.O / total, D: present.D / total, V: present.V / total };
}

export function rawScore(sub: SubScores, coRatedCount: number, cfg: EngineConfig = ENGINE_CONFIG): number {
  const w = weightsFor(sub, coRatedCount, cfg);
  return w.R * sub.R + w.O * sub.O + w.D * sub.D + w.V * (sub.V ?? 0);
}

/** Skor akhir 0..100 = 100·σ(k(raw − c)). Belum dibulatkan; tampilan & tier pakai normalizeScore. */
export function calibrated(raw: number, cfg: Pick<EngineConfig, 'k' | 'c'> = ENGINE_CONFIG): number {
  return 100 / (1 + Math.exp(-cfg.k * (raw - cfg.c)));
}

export function subScores(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog, cfg: EngineConfig = ENGINE_CONFIG) {
  const { R, n, rho } = ratingScore(a, b, cfg);
  const sub: SubScores = { R, O: overlapScore(a, b, catalog), D: dnaScore(a, b, catalog) };
  return { sub, coRatedCount: n, rho };
}
