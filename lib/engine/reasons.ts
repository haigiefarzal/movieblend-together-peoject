import type { BlendResult, DifferReason, FunReason, I18nRef, MatchReason } from '@/lib/types';
import { genreSlug } from '@/lib/tmdb/genres';
import { meanRating, watchWeight } from './features';
import { byFilm, coRated } from './score';
import type { EngineProfile, FilmCatalog } from './types';

/**
 * Tiga alasan di halaman hasil: satu cocok, satu beda, satu fakta lucu (docs/engine.md).
 * Hasilnya key i18n + parameter; judul pakai judul Letterboxd kalau ada.
 */

/** Minggu ISO 8601 (Senin–Minggu), mis. "2025-W09". */
export function isoWeek(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3); // Kamis di minggu yang sama
  const year = d.getUTCFullYear();
  const week1 = new Date(Date.UTC(year, 0, 4));
  week1.setUTCDate(week1.getUTCDate() - ((week1.getUTCDay() + 6) % 7) + 3);
  return `${year}-W${String(1 + Math.round((d.getTime() - week1.getTime()) / 604_800_000)).padStart(2, '0')}`;
}

export function sameIsoWeek(a?: string, b?: string): boolean {
  return Boolean(a && b && isoWeek(a) === isoWeek(b));
}

function titleOf(id: number, a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): string {
  return byFilm(a).get(id)?.title ?? byFilm(b).get(id)?.title ?? catalog.get(id)?.title ?? '';
}

/** Bobot genre (atau sutradara) per orang: Σ bobot tontonan positif, dinormalisasi jadi pangsa 0..1. */
function shares(profile: EngineProfile, catalog: FilmCatalog, pick: (id: number) => readonly (number | string)[]) {
  const mean = meanRating(profile);
  const totals = new Map<number | string, number>();
  let sum = 0;
  for (const w of profile.watches) {
    const weight = watchWeight(w.rating, w.liked, mean);
    if (weight <= 0) continue;
    for (const key of pick(w.tmdbId)) {
      totals.set(key, (totals.get(key) ?? 0) + weight);
      sum += weight;
    }
  }
  return new Map([...totals].map(([k, v]) => [k, sum ? v / sum : 0]));
}

function match(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): I18nRef<MatchReason> {
  const loved = coRated(a, b)
    .filter(([, ra, rb]) => ra >= 4.5 && rb >= 4.5)
    .sort((x, y) => y[1] + y[2] - (x[1] + x[2]) || (catalog.get(x[0])?.voteCount ?? 0) - (catalog.get(y[0])?.voteCount ?? 0));
  if (loved[0]) return { key: 'reason.match.bothLoved', params: { title: titleOf(loved[0][0], a, b, catalog) } };

  const directorsOf = (id: number) => catalog.get(id)?.directorIds ?? [];
  const da = shares(a, catalog, directorsOf);
  const db = shares(b, catalog, directorsOf);
  let bestDirector: { id: number; s: number } | null = null;
  for (const [id, s] of da) {
    const both = Math.min(s, db.get(id) ?? 0);
    if (both > 0 && (!bestDirector || both > bestDirector.s)) bestDirector = { id: id as number, s: both };
  }
  if (bestDirector) {
    for (const film of catalog.values()) {
      const i = film.directorIds.indexOf(bestDirector.id);
      if (i >= 0 && film.directorNames[i]) return { key: 'reason.match.sharedDirector', params: { director: film.directorNames[i] as string } };
    }
  }

  const genre = topSharedGenre(a, b, catalog);
  return { key: 'reason.match.sharedGenre', params: { genre: genre ?? 'drama' } };
}

function topSharedGenre(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): string | undefined {
  const genresOf = (id: number) => catalog.get(id)?.genreIds ?? [];
  const ga = shares(a, catalog, genresOf);
  const gb = shares(b, catalog, genresOf);
  let best: { id: number; s: number } | null = null;
  for (const [id, s] of ga) {
    const both = Math.min(s, gb.get(id) ?? 0);
    if (genreSlug(id as number) && (!best || both > best.s)) best = { id: id as number, s: both };
  }
  return best ? genreSlug(best.id) : undefined;
}

function differ(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): I18nRef<DifferReason> {
  const fights = coRated(a, b)
    .map(([id, ra, rb]) => ({ id, ra, rb, gap: Math.abs(ra - rb) }))
    .sort((x, y) => y.gap - x.gap);
  const top = fights[0];
  if (top && top.gap >= 2) {
    return { key: 'reason.differ.biggestFight', params: { title: titleOf(top.id, a, b, catalog), ratingA: top.ra, ratingB: top.rb } };
  }

  const genresOf = (id: number) => catalog.get(id)?.genreIds ?? [];
  const ga = shares(a, catalog, genresOf);
  const gb = shares(b, catalog, genresOf);
  let split: { id: number; gap: number; fan: 'a' | 'b' } | null = null;
  for (const id of new Set([...ga.keys(), ...gb.keys()])) {
    const sa = ga.get(id) ?? 0;
    const sb = gb.get(id) ?? 0;
    const gap = Math.abs(sa - sb);
    if (genreSlug(id as number) && (!split || gap > split.gap)) split = { id: id as number, gap, fan: sa > sb ? 'a' : 'b' };
  }
  if (split && split.gap >= 0.08) {
    return { key: 'reason.differ.genreSplit', params: { genre: genreSlug(split.id) as string, fan: split.fan } };
  }
  const shared = a.watches.filter((w) => byFilm(b).has(w.tmdbId)).length;
  return { key: 'reason.differ.fewShared', params: { count: shared } };
}

function fun(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): I18nRef<FunReason> {
  const bm = byFilm(b);
  const shared = [...byFilm(a).values()].filter((w) => bm.has(w.tmdbId));
  const telepathy = shared
    .filter((w) => sameIsoWeek(w.watchedOn, bm.get(w.tmdbId)?.watchedOn))
    .sort((x, y) => (y.watchedOn ?? '').localeCompare(x.watchedOn ?? ''));
  if (telepathy[0]) return { key: 'reason.fun.telepathy', params: { title: titleOf(telepathy[0].tmdbId, a, b, catalog) } };

  const rare = shared
    .map((w) => ({ id: w.tmdbId, votes: catalog.get(w.tmdbId)?.voteCount }))
    .filter((x): x is { id: number; votes: number } => typeof x.votes === 'number')
    .sort((x, y) => x.votes - y.votes);
  if (rare[0] && rare[0].votes < 5000) {
    return { key: 'reason.fun.rareOverlap', params: { title: titleOf(rare[0].id, a, b, catalog), votes: rare[0].votes } };
  }
  return { key: 'reason.fun.sharedCount', params: { count: shared.length } };
}

export function computeReasons(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog): BlendResult['reasons'] {
  return { match: match(a, b, catalog), differ: differ(a, b, catalog), fun: fun(a, b, catalog) };
}
