import { describe, expect, it, vi } from 'vitest';
import type { EngineProfile, FilmFeatures } from '@/lib/engine/types';
import type { TmdbMovie } from '@/lib/tmdb/client';
import { buildShelves, type RecsTmdb } from './build';
import { hydrateShelves, shelfFilmIds } from './hydrate';
import { profileRegion, regionProviders, upcomingRelease } from './regions';
import { rankShelves, seenTogether, type Candidate, type ShelfInput } from './shelves';
import { rankTogether } from './together';

const film = (id: number, extra: Partial<FilmFeatures> = {}): FilmFeatures => ({
  tmdbId: id,
  title: `Film ${id}`,
  year: 2018,
  genreIds: [18],
  directorIds: [id],
  directorNames: [`Director ${id}`],
  countryCodes: ['US'],
  keywordIds: [],
  companyIds: [],
  language: 'en',
  voteCount: 3000,
  voteAverage: 7.5,
  posterPath: `/p${id}.jpg`,
  ...extra,
});

// A & B suka horor (27), B juga drama. Film 1-4 udah ditonton.
const watchedFilms = [film(1, { genreIds: [27] }), film(2, { genreIds: [27] }), film(3, { genreIds: [18] }), film(4, { genreIds: [27, 53] })];
const catalog = new Map(watchedFilms.map((f) => [f.tmdbId, f]));
const a: EngineProfile = { watches: [{ tmdbId: 1, rating: 5, title: 'Hereditary' }, { tmdbId: 2, rating: 4.5 }, { tmdbId: 4, rating: 2, watchedOn: '2025-03-01' }] };
const b: EngineProfile = { watches: [{ tmdbId: 1, rating: 4.5 }, { tmdbId: 3, rating: 5, title: 'Aftersun' }, { tmdbId: 4, rating: 5, watchedOn: '2025-03-02' }] };

const base = (extra: Partial<ShelfInput> = {}): ShelfInput => ({
  a,
  b,
  names: { a: 'ayu', b: 'budi' },
  regions: { a: 'ID', b: 'US' },
  confidence: 'high',
  catalog,
  candidates: [],
  upcoming: [],
  releases: new Map(),
  providers: new Map(),
  ...extra,
});

describe('rak Tonton Bareng', () => {
  const candidates: Candidate[] = [
    { film: film(1, { genreIds: [27] }) }, // udah ditonton dua-duanya -> dibuang
    { film: film(3) }, // udah ditonton B -> dibuang
    { film: film(10, { genreIds: [27] }), seed: { tmdbId: 1, owner: 'both' } },
    { film: film(11, { genreIds: [10749], voteAverage: 6 }) },
    { film: film(12, { genreIds: [27], posterPath: null }) }, // tanpa poster -> dibuang
    { film: film(13, { genreIds: [27], directorIds: [99], collectionId: 7 }) },
    { film: film(14, { genreIds: [27], directorIds: [99], collectionId: 7 }) },
    { film: film(15, { genreIds: [27], directorIds: [99], collectionId: 7 }) }, // franchise ke-3 -> dibuang
  ];
  const shelves = rankShelves(base({ candidates }));
  const ids = shelves.watchTogether.map((r) => r.film.tmdbId);

  it('film yang udah ditonton salah satu pihak nggak pernah muncul', () => {
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(3);
  });

  it('film tanpa poster dibuang', () => expect(ids).not.toContain(12));

  it('maks 2 film per sutradara/franchise', () => {
    expect(ids.filter((id) => [13, 14, 15].includes(id))).toHaveLength(2);
  });

  it('urutan = rankTogether()', () => {
    expect(shelves.watchTogether).toEqual(rankTogether(shelves.watchTogether));
  });

  it('kartu lengkap: link Letterboxd, alasan, region A & B', () => {
    const card = shelves.watchTogether.find((r) => r.film.tmdbId === 10)!;
    expect(card.letterboxdUrl).toBe('https://letterboxd.com/tmdb/10');
    expect(card.why).toEqual({ key: 'sharedFavorite', params: { title: 'Hereditary' } });
    expect(card.byRegion.map((r) => r.region)).toEqual(['ID', 'US']);
    expect(card.together).toBeGreaterThan(0);
    expect(card.genreIds).toEqual([27]); // dibaca kartu share (sprite) + Movie Night
  });

  it('keyakinan rendah -> alasan safePick', () => {
    const low = rankShelves(base({ candidates, confidence: 'low' }));
    expect(low.watchTogether.every((r) => r.why.key === 'safePick')).toBe(true);
  });
});

describe('rak Satu Udah, Satu Belum', () => {
  it('film >= 4 bintang dari satu pihak yang belum ditonton pihak lain, arah dicatat', () => {
    const shelves = rankShelves(base());
    const toB = shelves.oneHasSeen.filter((r) => r.recommendedTo === 'b').map((r) => r.film.tmdbId);
    const toA = shelves.oneHasSeen.filter((r) => r.recommendedTo === 'a').map((r) => r.film.tmdbId);
    expect(toB).toEqual([2]); // A kasih 4.5, B belum nonton (film 1 udah ditonton dua-duanya)
    expect(toA).toEqual([3]); // B kasih 5 (Aftersun); film 4 udah ditonton A
    const aftersun = shelves.oneHasSeen.find((r) => r.film.tmdbId === 3)!;
    expect(aftersun.film.letterboxdTitle).toBe('Aftersun');
    expect(aftersun.why).toEqual({ key: 'oneLoved', params: { name: 'budi', other: 'ayu' } });
    expect(aftersun.forB).toBe(1);
  });
});

describe('rak Segera Tayang', () => {
  it('beda region: tiap kartu punya dua entri byRegion; cuma yang ada tanggal rilis', () => {
    const shelves = rankShelves(
      base({
        upcoming: [{ film: film(20) }, { film: film(21) }, { film: film(22, { posterPath: null }) }],
        releases: new Map([
          [20, { ID: '2026-12-24', US: undefined }],
          [22, { US: '2026-12-20' }],
        ]),
      }),
    );
    expect(shelves.comingSoon.map((r) => r.film.tmdbId)).toEqual([20]);
    expect(shelves.comingSoon[0]!.byRegion).toEqual([
      { region: 'ID', releaseDate: '2026-12-24', providers: undefined },
      { region: 'US', releaseDate: undefined, providers: undefined },
    ]);
    expect(shelves.comingSoon[0]!.why).toEqual({ key: 'releaseIn', params: { date: '2026-12-24' } });
  });
});

describe('rak Udah Ditonton Berdua', () => {
  it('badge: telepati dulu, lalu paling berantem, lalu paling kompak', () => {
    const list = seenTogether({ a, b, catalog });
    expect(list.map((s) => [s.film.tmdbId, s.badge])).toEqual([
      [4, 'telepathy'], // minggu ISO sama (1 & 2 Mar 2025)
      [1, undefined], // 5 vs 4.5
    ]);
    expect(list[0]).toMatchObject({ ratingA: 2, ratingB: 5 });
  });

  it('paling kompak & paling berantem', () => {
    const x: EngineProfile = { watches: [{ tmdbId: 1, rating: 4 }, { tmdbId: 2, rating: 5 }, { tmdbId: 3, rating: 3 }] };
    const y: EngineProfile = { watches: [{ tmdbId: 1, rating: 4 }, { tmdbId: 2, rating: 1 }, { tmdbId: 3, rating: 3.5 }] };
    const list = seenTogether({ a: x, b: y, catalog });
    expect(Object.fromEntries(list.map((s) => [s.film.tmdbId, s.badge]))).toEqual({ 1: 'in-sync', 2: 'biggest-fight', 3: undefined });
    expect(list[0]!.film.tmdbId).toBe(2);
  });

  it('film tanpa poster nggak tampil (badge tetap dihitung dari semua irisan)', () => {
    const noPoster = new Map(catalog);
    noPoster.set(2, { ...catalog.get(2)!, posterPath: null });
    const x: EngineProfile = { watches: [{ tmdbId: 1, rating: 4 }, { tmdbId: 2, rating: 5 }, { tmdbId: 3, rating: 3 }] };
    const y: EngineProfile = { watches: [{ tmdbId: 1, rating: 4 }, { tmdbId: 2, rating: 1 }, { tmdbId: 3, rating: 3.5 }] };
    const list = seenTogether({ a: x, b: y, catalog: noPoster });
    expect(list.map((s) => s.film.tmdbId)).toEqual([1, 3]);
    expect(list.every((s) => s.badge !== 'biggest-fight')).toBe(true);
  });
});

describe('region & platform', () => {
  const dates = [
    { iso_3166_1: 'ID', release_dates: [{ release_date: '2026-11-01T00:00:00Z', type: 3 }, { release_date: '2027-01-10T00:00:00Z', type: 4 }] },
    { iso_3166_1: 'US', release_dates: [{ release_date: '2026-12-25T00:00:00Z', type: 3 }] },
  ];
  it('tanggal rilis mendatang: bioskop dulu, lalu digital', () => {
    expect(upcomingRelease(dates, 'US', '2026-12-03')).toBe('2026-12-25');
    expect(upcomingRelease(dates, 'ID', '2026-12-03')).toBe('2027-01-10'); // bioskop udah lewat
    expect(upcomingRelease(dates, 'BR', '2026-12-03')).toBeUndefined();
  });
  it('platform langganan + gratis, tanpa dobel', () => {
    const p = { ID: { flatrate: [{ provider_name: 'Netflix', provider_id: 8 }], free: [{ provider_name: 'Netflix', provider_id: 8 }] } };
    expect(regionProviders(p, 'ID')).toEqual(['Netflix']);
    expect(regionProviders(p, 'US')).toBeUndefined();
  });
  it('region profil: isi -> pakai; kosong -> dari locale; masih kosong -> US', () => {
    expect(profileRegion('BR', 'pt-BR')).toBe('BR');
    expect(profileRegion(null, 'id-ID')).toBe('ID');
    expect(profileRegion(null, 'en')).toBe('US');
  });
});

describe('sinopsis per bahasa', () => {
  it('pakai locale pengguna, fallback en-US, judul Letterboxd nggak diganti', () => {
    const shelves = rankShelves(base());
    const ids = shelfFilmIds(shelves);
    const hydrated = hydrateShelves(shelves, new Map([[3, { title: 'Aftersun', overview: 'Sinopsis ID' }]]), new Map(ids.map((id) => [id, { title: `Film ${id}`, overview: `EN ${id}` }])));
    expect(hydrated.oneHasSeen.find((r) => r.film.tmdbId === 3)!.synopsis).toBe('Sinopsis ID');
    expect(hydrated.oneHasSeen.find((r) => r.film.tmdbId === 2)!.synopsis).toBe('EN 2');
  });
});

describe('buildShelves (TMDB palsu)', () => {
  it('kandidat dari rekomendasi + discover + upcoming, dilengkapi, platform cuma buat yang tampil', async () => {
    const m = (id: number, extra: Partial<TmdbMovie> = {}): TmdbMovie => ({ id, title: `Film ${id}`, release_date: '2019-01-01', poster_path: `/p${id}.jpg`, vote_count: 2000, vote_average: 7.4, genre_ids: [27], original_language: 'en', ...extra });
    const tmdb: RecsTmdb = {
      recommendations: vi.fn(async (id: number) => (id === 1 ? [m(30), m(1), m(31, { poster_path: null })] : [m(32)])),
      discover: vi.fn(async () => [m(33)]),
      upcoming: vi.fn(async (region: string, page = 1) => (page === 1 ? [m(region === 'ID' ? 40 : 41, { release_date: '2026-12-20' })] : [])),
      releaseDates: vi.fn(async (id: number) => [{ iso_3166_1: id === 40 ? 'ID' : 'US', release_dates: [{ release_date: '2026-12-20T00:00:00Z', type: 3 }] }]),
      watchProviders: vi.fn(async () => ({ ID: { flatrate: [{ provider_name: 'Netflix', provider_id: 8 }] } })),
    };
    const cat = new Map(catalog);
    const enrich = vi.fn(async (ids: number[]) => {
      for (const id of ids) cat.set(id, film(id, { genreIds: [27] }));
    });
    const shelves = await buildShelves({ a, b, names: { a: 'ayu', b: 'budi' }, regions: { a: 'ID', b: 'US' }, confidence: 'high', today: '2026-12-03' }, { tmdb, catalog: cat, enrich });

    const together = shelves.watchTogether.map((r) => r.film.tmdbId);
    expect(together).toEqual(expect.arrayContaining([30, 32, 33]));
    expect(together).not.toContain(1); // udah ditonton
    expect(together).not.toContain(31); // tanpa poster
    expect(shelves.comingSoon.map((r) => r.film.tmdbId).sort()).toEqual([40, 41]);
    expect(enrich).toHaveBeenCalled();
    expect(shelves.watchTogether[0]!.byRegion[0]).toMatchObject({ region: 'ID', providers: ['Netflix'] });
    const shown = new Set([...shelves.watchTogether, ...shelves.oneHasSeen, ...shelves.comingSoon].map((r) => r.film.tmdbId));
    expect(vi.mocked(tmdb.watchProviders).mock.calls.length).toBe(shown.size);
  });
});
