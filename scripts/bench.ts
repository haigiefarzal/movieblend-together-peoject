/**
 * Ukur bagian yang paling berat di server, tanpa jaringan & database:
 *   pnpm bench
 * 1. computeBlend: dua profil @ 3.000 film (target < 300 ms).
 * 2. buildShelves: jumlah request TMDB blend pertama (dingin) vs blend kedua dengan orang yang sama (hangat,
 *    nyimulasiin Next Data Cache di lib/tmdb/client.ts). TMDB palsu dengan latensi 40 ms.
 * 3. Render kartu share (next/og) per format.
 */
import { performance } from 'node:perf_hooks';
import en from '../messages/en.json';
import { computeBlend } from '../lib/engine/blend';
import type { EngineProfile, FilmFeatures } from '../lib/engine/types';
import { buildShelves, type RecsTmdb } from '../lib/recs/build';
import { shareCardData } from '../lib/share/render/data';
import { SHARE_FORMATS, type ShareFormat } from '../lib/share/render/formats';
import { renderShareCard } from '../lib/share/render/render.server';
import type { TmdbMovie } from '../lib/tmdb/client';
import { EMPTY_SHELVES } from '../tests/fixtures/blend-repo';

const CATALOG_SIZE = 8_000;
const WATCHES = 3_000;
const LATENCY_MS = 40;

/** PRNG deterministik (mulberry32), biar hasil bisa dibandingin antar run. */
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = rng(42);
const GENRES = [12, 14, 16, 18, 27, 28, 35, 36, 53, 80, 99, 878, 9648, 10402, 10749, 10751, 10752];
const COUNTRIES = ['US', 'GB', 'FR', 'JP', 'KR', 'ID', 'IN', 'DE', 'IT', 'ES'];

function film(id: number): FilmFeatures {
  const r = rng(id);
  return {
    tmdbId: id,
    title: `Film ${id}`,
    year: 1950 + Math.floor(r() * 76),
    genreIds: [GENRES[Math.floor(r() * GENRES.length)]!, GENRES[Math.floor(r() * GENRES.length)]!],
    directorIds: [100_000 + Math.floor(r() * 1_500)],
    directorNames: ['Someone'],
    countryCodes: [COUNTRIES[Math.floor(r() * COUNTRIES.length)]!],
    keywordIds: Array.from({ length: 6 }, () => 200_000 + Math.floor(r() * 4_000)),
    companyIds: [300_000 + Math.floor(r() * 800)],
    language: 'en',
    voteCount: Math.floor(r() * 20_000),
    voteAverage: 4 + r() * 5,
    posterPath: `/p${id}.jpg`,
    runtime: 80 + Math.floor(r() * 80),
    collectionId: null,
  };
}

const catalog = new Map<number, FilmFeatures>();
for (let id = 1; id <= CATALOG_SIZE; id++) catalog.set(id, film(id));

function profile(offset: number, taste: number): EngineProfile {
  const ids = new Set<number>();
  while (ids.size < WATCHES) ids.add(1 + ((offset + Math.floor(rand() * CATALOG_SIZE * 0.6)) % CATALOG_SIZE));
  return {
    source: 'zip',
    watches: [...ids].map((tmdbId) => ({
      tmdbId,
      rating: Math.max(0.5, Math.min(5, Math.round((2.5 + Math.sin(tmdbId * taste) * 2 + (rand() - 0.5)) * 2) / 2)),
      liked: rand() < 0.1,
      watchedOn: `20${String(10 + Math.floor(rand() * 16)).padStart(2, '0')}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`,
    })),
  };
}

const A = profile(0, 0.001);
const B = profile(1_500, 0.0012);
const C = profile(3_000, 0.0009);

function median(xs: number[]) {
  const s = [...xs].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)]!;
}

async function timed<T>(fn: () => Promise<T> | T): Promise<[T, number]> {
  const start = performance.now();
  const value = await fn();
  return [value, performance.now() - start];
}

function fakeTmdb() {
  const counts = { total: 0 } as Record<string, number> & { total: number };
  const cache = new Map<string, unknown>();
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const movies = (seed: number, n: number): TmdbMovie[] =>
    Array.from({ length: n }, (_, i) => {
      const id = 10_000 + ((seed * 31 + i * 97) % 50_000);
      return { id, title: `Rec ${id}`, release_date: '2026-12-20', poster_path: `/r${id}.jpg`, vote_count: 500, vote_average: 7, genre_ids: [18] };
    });
  /** `warm` = pakai cache bareng (kayak Next Data Cache yang dibagi semua fungsi). */
  function client(warm: boolean): RecsTmdb {
    const call = async <T>(name: string, key: string, make: () => T): Promise<T> => {
      const cacheKey = `${name}:${key}`;
      if (warm && cache.has(cacheKey)) return cache.get(cacheKey) as T;
      counts.total += 1;
      counts[name] = (counts[name] ?? 0) + 1;
      await sleep(LATENCY_MS);
      const value = make();
      cache.set(cacheKey, value);
      return value;
    };
    return {
      recommendations: (id) => call('recommendations', String(id), () => movies(id, 20)),
      discover: (p) => call('discover', JSON.stringify(p), () => movies(7, 20)),
      upcoming: (region, page = 1) => call('upcoming', `${region}:${page}`, () => movies(region.charCodeAt(0) * page, 20)),
      releaseDates: (id) =>
        call('releaseDates', String(id), () => [
          { iso_3166_1: 'ID', release_dates: [{ release_date: '2026-12-20T00:00:00.000Z', type: 3 }] },
          { iso_3166_1: 'US', release_dates: [{ release_date: '2026-12-18T00:00:00.000Z', type: 3 }] },
        ]),
      watchProviders: (id) => call('watchProviders', String(id), () => ({ ID: { flatrate: [{ provider_name: 'Netflix', provider_id: 8 }] } })),
    };
  }
  return { client, counts, reset: () => Object.keys(counts).forEach((k) => (counts[k] = 0)) };
}

async function benchShelves() {
  const tmdb = fakeTmdb();
  const input = (b: EngineProfile) => ({
    a: A,
    b,
    names: { a: 'a', b: 'b' },
    regions: { a: 'ID', b: 'US' },
    confidence: 'high' as const,
    today: '2026-12-04',
  });
  const deps = (warm: boolean) => ({
    tmdb: tmdb.client(warm),
    catalog: new Map(catalog),
    enrich: async () => {},
  });
  const [, cold] = await timed(() => buildShelves(input(B), deps(true)));
  const coldCalls = { ...tmdb.counts };
  tmdb.reset();
  const [, warm] = await timed(() => buildShelves(input(C), deps(true)));
  const warmCalls = { ...tmdb.counts };
  return { cold, warm, coldCalls, warmCalls };
}

async function benchShare() {
  const base = {
    blend: {
      id: 'b',
      inviterId: 'a',
      inviteeId: 'b',
      expiresAt: '',
      inviterRelationship: 'bestie' as const,
      inviteeRelationship: 'bestie' as const,
      relationship: 'bestie' as const,
      status: 'accepted' as const,
      share: { public: true, hideRatings: true, hideUsernames: false },
      shareChoices: { a: { public: true, hideRatings: true, hideUsernames: false }, b: { public: true, hideRatings: true, hideUsernames: false } },
      result: {
        score: 76,
        confidence: 'medium' as const,
        sub: { R: 0.5, O: 0.1, D: 0.8 },
        relationship: 'bestie' as const,
        reasons: {
          match: { key: 'reason.match.sharedGenre', params: { genre: 'drama' } },
          differ: { key: 'reason.differ.fewShared', params: { count: 3 } },
          fun: { key: 'reason.fun.sharedCount', params: { count: 3 } },
        },
        personas: { a: 'eclectic', b: 'eclectic', duo: 'eclectic' },
      },
    },
    shelves: EMPTY_SHELVES,
    usernames: { a: 'a', b: 'b' },
    scale: 1,
    locale: 'en',
    messages: en,
  };
  const out: Record<string, number> = {};
  for (const format of Object.keys(SHARE_FORMATS) as ShareFormat[]) {
    const runs: number[] = [];
    for (let i = 0; i < 4; i++) {
      const data = shareCardData({ ...base, format } as Parameters<typeof shareCardData>[0]);
      if (!data) throw new Error('shareCardData null');
      const [, ms] = await timed(async () => (await renderShareCard(data, {})).arrayBuffer());
      if (i > 0) runs.push(ms); // run pertama = muat font/WASM
    }
    out[format] = median(runs);
  }
  return out;
}

async function main() {
  computeBlend(A, B, catalog, 'bestie'); // pemanasan JIT
  const blendRuns: number[] = [];
  for (let i = 0; i < 7; i++) blendRuns.push((await timed(() => computeBlend(A, B, catalog, 'bestie')))[1]);
  const blendMs = median(blendRuns);

  const shelves = await benchShelves();
  const share = await benchShare();

  const fmt = (ms: number) => `${ms.toFixed(0)} ms`;
  console.log(`\ncomputeBlend (2 × ${WATCHES} film, katalog ${CATALOG_SIZE}): median ${fmt(blendMs)} ${blendMs < 300 ? '✅' : '⚠️  > 300 ms'}`);
  console.log(`\nbuildShelves, TMDB palsu ${LATENCY_MS} ms/request:`);
  console.log(`  blend pertama (cache dingin): ${fmt(shelves.cold)}, ${shelves.coldCalls.total} request`, shelves.coldCalls);
  console.log(`  blend kedua, orang A sama (cache hangat): ${fmt(shelves.warm)}, ${shelves.warmCalls.total} request`, shelves.warmCalls);
  console.log('\nRender kartu share (median, tanpa run pertama):');
  for (const [format, ms] of Object.entries(share)) console.log(`  ${format.padEnd(6)} ${fmt(ms)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
