import { tasteVector } from '@/lib/engine/features';
import type { EngineProfile, FilmFeatures } from '@/lib/engine/types';
import type { TmdbClient, TmdbMovie } from '@/lib/tmdb/client';
import { releaseYear } from '@/lib/tmdb/client';
import type { BlendResult, Shelves } from '@/lib/types';
import { mapLimit } from '@/lib/util/pool';
import { predictLike } from './predict';
import { regionList, rankShelves, sharedTop, type Candidate, type ShelfInput } from './shelves';
import { regionProviders, upcomingRelease } from './regions';
import { togetherScore } from './together';

/**
 * Kumpulin kandidat dari TMDB lalu susun 4 rak. Dua tahap biar hemat request:
 * skor kasar dari data dasar (genre, tahun, bahasa) -> 60 teratas dilengkapi (sutradara, keyword) -> skor ulang.
 */

const SEEDS_PER_PERSON = 20;
const SHORTLIST = 60;
const UPCOMING_PAGES = 2;
const UPCOMING_SHORTLIST = 30;

export type RecsTmdb = Pick<TmdbClient, 'recommendations' | 'discover' | 'upcoming' | 'releaseDates' | 'watchProviders'>;

export interface BuildInput {
  a: EngineProfile;
  b: EngineProfile;
  names: ShelfInput['names'];
  regions: ShelfInput['regions'];
  confidence: BlendResult['confidence'];
  today: string; // ISO date
}

export interface BuildDeps {
  tmdb: RecsTmdb;
  /** Katalog film (dipakai & diisi): film yang ditonton harus udah ada. */
  catalog: Map<number, FilmFeatures>;
  /** Lengkapi film (sutradara, keyword, studio) lalu masukin ke `catalog`. */
  enrich: (ids: number[]) => Promise<void>;
  concurrency?: number;
}

export function basicFeatures(m: TmdbMovie): FilmFeatures {
  return {
    tmdbId: m.id,
    title: m.title,
    year: releaseYear(m),
    genreIds: m.genre_ids ?? [],
    directorIds: [],
    directorNames: [],
    countryCodes: [],
    keywordIds: [],
    companyIds: [],
    language: m.original_language ?? null,
    voteCount: m.vote_count ?? null,
    voteAverage: m.vote_average ?? null,
    posterPath: m.poster_path ?? null,
  };
}

/** 20 film rating tertinggi (lalu like, lalu terbaru). */
export function seeds(profile: EngineProfile, n = SEEDS_PER_PERSON): number[] {
  return [...profile.watches]
    .filter((w) => (w.rating ?? 0) >= 3.5 || w.liked)
    .sort((x, y) => (y.rating ?? 0) - (x.rating ?? 0) || Number(Boolean(y.liked)) - Number(Boolean(x.liked)) || (y.watchedOn ?? '').localeCompare(x.watchedOn ?? ''))
    .slice(0, n)
    .map((w) => w.tmdbId);
}

export async function buildShelves(input: BuildInput, deps: BuildDeps): Promise<Shelves> {
  const limit = deps.concurrency ?? 6;
  const { catalog } = deps;
  const watched = new Set([...input.a.watches, ...input.b.watches].map((w) => w.tmdbId));
  const tasteA = tasteVector(input.a, catalog);
  const tasteB = tasteVector(input.b, catalog);
  const prelim = (f: FilmFeatures) => togetherScore(predictLike(tasteA, f), predictLike(tasteB, f));

  // 1. Kandidat: rekomendasi TMDB dari film favorit masing-masing + discover dari selera bersama.
  const seedA = seeds(input.a);
  const seedB = new Set(seeds(input.b));
  const seedOwner = new Map<number, 'a' | 'b' | 'both'>();
  for (const id of seedA) seedOwner.set(id, seedB.has(id) ? 'both' : 'a');
  for (const id of seedB) if (!seedOwner.has(id)) seedOwner.set(id, 'b');

  const candidates = new Map<number, Candidate>();
  const add = (m: TmdbMovie, seed?: Candidate['seed']) => {
    if (watched.has(m.id) || !m.poster_path) return;
    const prev = candidates.get(m.id);
    // Kandidat yang muncul dari favorit berdua lebih kuat alasannya.
    if (!prev || (seed?.owner === 'both' && prev.seed?.owner !== 'both')) candidates.set(m.id, { film: basicFeatures(m), seed: seed ?? prev?.seed });
  };
  await mapLimit([...seedOwner], limit, async ([id, owner]) => {
    for (const m of await deps.tmdb.recommendations(id).catch(() => [] as TmdbMovie[])) add(m, { tmdbId: id, owner });
  });
  const ctx = { a: input.a, b: input.b, catalog };
  const genres = sharedTop(ctx, (f) => f.genreIds).slice(0, 3);
  const directors = sharedTop(ctx, (f) => f.directorIds).slice(0, 5);
  const discovered = await Promise.all([
    genres.length ? deps.tmdb.discover({ withGenres: genres }).catch(() => []) : [],
    directors.length ? deps.tmdb.discover({ withCrew: directors, minVotes: 50 }).catch(() => []) : [],
  ]);
  for (const m of discovered.flat()) add(m);

  // 2. Shortlist pakai data dasar, lengkapi, skor ulang di rankShelves.
  const shortlist = [...candidates.values()].sort((x, y) => prelim(y.film) - prelim(x.film)).slice(0, SHORTLIST);

  // 3. Segera tayang di region A & B.
  const regions = regionList(input.regions);
  const upcomingRaw = new Map<number, TmdbMovie>();
  for (const region of regions) {
    for (let page = 1; page <= UPCOMING_PAGES; page++) {
      for (const m of await deps.tmdb.upcoming(region, page).catch(() => [] as TmdbMovie[])) {
        if (!watched.has(m.id) && m.poster_path) upcomingRaw.set(m.id, m);
      }
    }
  }
  const upcomingShort = [...upcomingRaw.values()]
    .map(basicFeatures)
    .sort((x, y) => prelim(y) - prelim(x))
    .slice(0, UPCOMING_SHORTLIST);
  const releases = new Map<number, Partial<Record<string, string>>>();
  await mapLimit(upcomingShort, limit, async (f) => {
    const dates = await deps.tmdb.releaseDates(f.tmdbId).catch(() => []);
    const perRegion = Object.fromEntries(regions.map((r) => [r, upcomingRelease(dates, r, input.today)]));
    if (Object.values(perRegion).some(Boolean)) releases.set(f.tmdbId, perRegion);
  });

  await deps.enrich([...shortlist.map((c) => c.film.tmdbId), ...upcomingShort.filter((f) => releases.has(f.tmdbId)).map((f) => f.tmdbId)]);
  const full = (c: Candidate): Candidate => ({ ...c, film: catalog.get(c.film.tmdbId) ?? c.film });

  const draft: ShelfInput = {
    ...input,
    catalog,
    candidates: shortlist.map(full),
    upcoming: upcomingShort.filter((f) => releases.has(f.tmdbId)).map((f) => full({ film: f })),
    releases,
    providers: new Map(),
  };
  const ranked = rankShelves(draft);

  // 4. Platform streaming (JustWatch) cuma buat film yang tampil.
  const shown = new Set([...ranked.watchTogether, ...ranked.oneHasSeen, ...ranked.comingSoon].map((r) => r.film.tmdbId));
  const providers = new Map<number, Partial<Record<string, string[]>>>();
  await mapLimit([...shown], limit, async (id) => {
    const p = await deps.tmdb.watchProviders(id).catch(() => ({}));
    providers.set(id, Object.fromEntries(regions.map((r) => [r, regionProviders(p, r)])));
  });
  return rankShelves({ ...draft, providers });
}
