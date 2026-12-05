import { meanRating, tasteVector, watchWeight } from '@/lib/engine/features';
import { sameIsoWeek } from '@/lib/engine/reasons';
import { byFilm } from '@/lib/engine/score';
import type { EngineProfile, FilmCatalog, FilmFeatures } from '@/lib/engine/types';
import { genreSlug } from '@/lib/tmdb/genres';
import type { BlendResult, Rec, RecWhy, RegionInfo, SharedWatch, Shelves } from '@/lib/types';
import { predictLike } from './predict';
import { letterboxdUrl, rankTogether, togetherScore } from './together';

/**
 * Susun 4 rak dari data yang udah dikumpulin (fungsi murni; I/O di build.ts). Spesifikasi: docs/recs.md.
 * Sinopsis diisi belakangan per bahasa (hydrate.ts), jadi di sini masih kosong.
 */

export const SHELF_MAX = 12;
export const ONE_HAS_SEEN_PER_SIDE = 6;
export const MAX_PER_DIRECTOR_OR_FRANCHISE = 2;

export interface Candidate {
  film: FilmFeatures;
  /** Film asal rekomendasi TMDB (kalau dari /recommendations) dan siapa pemiliknya. */
  seed?: { tmdbId: number; owner: 'a' | 'b' | 'both' };
}

export interface ShelfInput {
  a: EngineProfile;
  b: EngineProfile;
  names: { a: string; b: string };
  regions: { a: string; b: string };
  confidence: BlendResult['confidence'];
  catalog: FilmCatalog; // film yang ditonton (udah lengkap)
  candidates: readonly Candidate[]; // calon "Tonton Bareng"
  upcoming: readonly Candidate[]; // calon "Segera Tayang"
  releases: ReadonlyMap<number, Partial<Record<string, string>>>; // tanggal rilis mendatang per region
  providers: ReadonlyMap<number, Partial<Record<string, string[]>>>; // platform streaming per region (JustWatch)
}

export function regionList(regions: ShelfInput['regions']): string[] {
  return regions.a === regions.b ? [regions.a] : [regions.a, regions.b];
}

function byRegion(input: ShelfInput, tmdbId: number): RegionInfo[] {
  return regionList(input.regions).map((region) => ({
    region,
    releaseDate: input.releases.get(tmdbId)?.[region],
    providers: input.providers.get(tmdbId)?.[region],
  }));
}

/** Genre/sutradara yang sama-sama disukai (pangsa terkecil dari dua orang, terbesar duluan). */
export function sharedTop(input: Pick<ShelfInput, 'a' | 'b' | 'catalog'>, pick: (f: FilmFeatures) => readonly number[]): number[] {
  const share = (p: EngineProfile) => {
    const mean = meanRating(p);
    const m = new Map<number, number>();
    let sum = 0;
    for (const w of p.watches) {
      const f = input.catalog.get(w.tmdbId);
      const weight = watchWeight(w.rating, w.liked, mean);
      if (!f || weight <= 0) continue;
      for (const k of pick(f)) {
        m.set(k, (m.get(k) ?? 0) + weight);
        sum += weight;
      }
    }
    return new Map([...m].map(([k, v]) => [k, v / (sum || 1)]));
  };
  const sa = share(input.a);
  const sb = share(input.b);
  return [...sa.keys()]
    .map((k) => ({ k, s: Math.min(sa.get(k) ?? 0, sb.get(k) ?? 0) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .map((x) => x.k);
}

function cardFilm(film: FilmFeatures, letterboxdTitle?: string): Rec['film'] {
  return { tmdbId: film.tmdbId, title: film.title, year: film.year ?? 0, letterboxdTitle, posterPath: film.posterPath as string };
}

/** Maks 2 film per sutradara / franchise per rak. */
function diverse<T extends { film: { tmdbId: number } }>(recs: T[], catalog: (id: number) => FilmFeatures | undefined, max: number): T[] {
  const used = new Map<string, number>();
  const out: T[] = [];
  for (const rec of recs) {
    const f = catalog(rec.film.tmdbId);
    const keys = [...(f?.directorIds ?? []).map((d) => `d${d}`), ...(f?.collectionId ? [`c${f.collectionId}`] : [])];
    if (keys.some((k) => (used.get(k) ?? 0) >= MAX_PER_DIRECTOR_OR_FRANCHISE)) continue;
    for (const k of keys) used.set(k, (used.get(k) ?? 0) + 1);
    out.push(rec);
    if (out.length >= max) break;
  }
  return out;
}

function titleOf(input: ShelfInput, tmdbId: number): string {
  return byFilm(input.a).get(tmdbId)?.title ?? byFilm(input.b).get(tmdbId)?.title ?? input.catalog.get(tmdbId)?.title ?? '';
}

function whyTogether(input: ShelfInput, c: Candidate, sharedDirectors: Set<number>, sharedGenres: number[]): RecWhy {
  if (input.confidence === 'low') return { key: 'safePick' };
  const director = c.film.directorIds.find((d) => sharedDirectors.has(d));
  if (director !== undefined) {
    const name = c.film.directorNames[c.film.directorIds.indexOf(director)];
    if (name) return { key: 'sharedDirector', params: { director: name } };
  }
  if (c.seed?.owner === 'both') return { key: 'sharedFavorite', params: { title: titleOf(input, c.seed.tmdbId) } };
  if (c.seed) return { key: 'similarTo', params: { title: titleOf(input, c.seed.tmdbId) } };
  const genre = sharedGenres.find((g) => c.film.genreIds.includes(g)) ?? c.film.genreIds[0];
  const slug = genre !== undefined ? genreSlug(genre) : undefined;
  return slug ? { key: 'sharedGenre', params: { genre: slug } } : { key: 'safePick' };
}

export function rankShelves(input: ShelfInput): Shelves {
  const tasteA = tasteVector(input.a, input.catalog);
  const tasteB = tasteVector(input.b, input.catalog);
  const watchedA = byFilm(input.a);
  const watchedB = byFilm(input.b);
  const seen = (id: number) => watchedA.has(id) || watchedB.has(id);
  const sharedDirectors = new Set(sharedTop(input, (f) => f.directorIds).slice(0, 10));
  const sharedGenres = sharedTop(input, (f) => f.genreIds);
  const lookup = new Map<number, FilmFeatures>([...input.catalog, ...input.candidates.map((c) => [c.film.tmdbId, c.film] as const), ...input.upcoming.map((c) => [c.film.tmdbId, c.film] as const)]);

  const toRec = (c: Candidate, why: RecWhy): Rec => {
    const forA = predictLike(tasteA, c.film);
    const forB = predictLike(tasteB, c.film);
    return {
      film: cardFilm(c.film),
      synopsis: '',
      runtime: c.film.runtime ?? undefined,
      director: c.film.directorNames[0],
      genreIds: c.film.genreIds,
      forA,
      forB,
      together: togetherScore(forA, forB),
      why,
      letterboxdUrl: letterboxdUrl(c.film.tmdbId),
      byRegion: byRegion(input, c.film.tmdbId),
    };
  };

  // Tonton Bareng: belum ditonton dua-duanya, wajib poster, urut togetherScore, maks 2 per sutradara/franchise.
  const uniq = new Map<number, Candidate>();
  for (const c of input.candidates) if (!seen(c.film.tmdbId) && c.film.posterPath && !uniq.has(c.film.tmdbId)) uniq.set(c.film.tmdbId, c);
  const watchTogether = diverse(
    rankTogether([...uniq.values()].map((c) => toRec(c, whyTogether(input, c, sharedDirectors, sharedGenres)))),
    (id) => lookup.get(id),
    SHELF_MAX,
  );

  // Satu Udah, Satu Belum: film >= 4 bintang dari satu pihak yang belum ditonton pihak lain.
  const oneSide = (from: EngineProfile, other: Map<number, unknown>, to: 'a' | 'b'): Rec[] => {
    const fromName = to === 'b' ? input.names.a : input.names.b;
    const otherName = to === 'b' ? input.names.b : input.names.a;
    const recs = from.watches
      .filter((w) => (w.rating ?? 0) >= 4 && !other.has(w.tmdbId))
      .map((w) => ({ w, film: input.catalog.get(w.tmdbId) }))
      .filter((x): x is { w: (typeof from.watches)[number]; film: FilmFeatures } => Boolean(x.film?.posterPath))
      .map(({ w, film }) => {
        const loved = (w.rating as number) / 5;
        const pred = predictLike(to === 'b' ? tasteB : tasteA, film);
        const forA = to === 'b' ? loved : pred;
        const forB = to === 'b' ? pred : loved;
        return {
          ...toRec({ film }, { key: 'oneLoved', params: { name: fromName, other: otherName } }),
          film: cardFilm(film, w.title),
          forA,
          forB,
          together: togetherScore(forA, forB),
          recommendedTo: to,
        } satisfies Rec;
      })
      .sort((x, y) => (to === 'b' ? y.forB - x.forB : y.forA - x.forA));
    return diverse(recs, (id) => lookup.get(id), ONE_HAS_SEEN_PER_SIDE);
  };
  const oneHasSeen = [...oneSide(input.a, watchedB, 'b'), ...oneSide(input.b, watchedA, 'a')];

  // Segera Tayang: rilis setelah hari ini di region A atau B, belum ditonton, wajib poster.
  const upcomingUniq = new Map<number, Candidate>();
  for (const c of input.upcoming) {
    const dates = input.releases.get(c.film.tmdbId);
    if (!seen(c.film.tmdbId) && c.film.posterPath && dates && Object.values(dates).some(Boolean)) upcomingUniq.set(c.film.tmdbId, c);
  }
  const comingSoon = diverse(
    rankTogether(
      [...upcomingUniq.values()].map((c) => {
        const dates = Object.values(input.releases.get(c.film.tmdbId) ?? {}).filter((d): d is string => Boolean(d)).sort();
        return toRec(c, { key: 'releaseIn', params: { date: dates[0] as string } });
      }),
    ),
    (id) => lookup.get(id),
    SHELF_MAX,
  );

  return { watchTogether, oneHasSeen, comingSoon, seenTogether: seenTogether(input) };
}

/** Udah Ditonton Berdua: badge dulu (Telepati, Paling Berantem, Paling Kompak), lalu rata-rata rating. */
export function seenTogether(input: Pick<ShelfInput, 'a' | 'b' | 'catalog'>): SharedWatch[] {
  const wb = byFilm(input.b);
  const shared = [...byFilm(input.a).values()].filter((w) => wb.has(w.tmdbId)).map((wa) => ({ wa, wbw: wb.get(wa.tmdbId) as (typeof wa) }));
  const gaps = shared.filter(({ wa, wbw }) => wa.rating !== undefined && wbw.rating !== undefined).map(({ wa, wbw }) => Math.abs((wa.rating as number) - (wbw.rating as number)));
  const maxGap = gaps.length ? Math.max(...gaps) : 0;
  const order = { telepathy: 0, 'biggest-fight': 1, 'in-sync': 2 } as const;
  return shared
    .map(({ wa, wbw }) => {
      const film = input.catalog.get(wa.tmdbId);
      const both = wa.rating !== undefined && wbw.rating !== undefined;
      const gap = both ? Math.abs((wa.rating as number) - (wbw.rating as number)) : -1;
      const badge: SharedWatch['badge'] = sameIsoWeek(wa.watchedOn, wbw.watchedOn)
        ? 'telepathy'
        : both && maxGap >= 2 && gap === maxGap
          ? 'biggest-fight'
          : both && gap === 0
            ? 'in-sync'
            : undefined;
      return {
        film: { tmdbId: wa.tmdbId, title: film?.title ?? wa.title ?? '', year: film?.year ?? 0, letterboxdTitle: wa.title ?? wbw.title, posterPath: film?.posterPath ?? undefined },
        ratingA: wa.rating,
        ratingB: wbw.rating,
        badge,
      } satisfies SharedWatch;
    })
    // Badge dihitung dari semua irisan dulu, baru kartu tanpa poster dibuang (docs/recs.md: kartu tanpa poster nggak tampil).
    .filter((s) => Boolean(s.film.posterPath))
    .sort((x, y) => {
      const bx = x.badge ? order[x.badge] : 9;
      const by = y.badge ? order[y.badge] : 9;
      const avg = (s: SharedWatch) => ((s.ratingA ?? 0) + (s.ratingB ?? 0)) / 2;
      return bx - by || avg(y) - avg(x);
    });
}
