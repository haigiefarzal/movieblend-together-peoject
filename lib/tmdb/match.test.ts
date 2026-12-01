import { describe, expect, it, vi } from 'vitest';
import type { TmdbMovie } from './client';
import { cacheKey, matchFilms, matchOne, normalizeTitle, scoreCandidate, type MatchCache, type SearchFn } from './match';

const movie = (id: number, title: string, release_date: string, extra: Partial<TmdbMovie> = {}): TmdbMovie => ({
  id,
  title,
  release_date,
  vote_count: 100,
  ...extra,
});

/** TMDB palsu: cari berdasarkan judul ternormalisasi + filter tahun. */
function fakeSearch(catalog: TmdbMovie[]): SearchFn & { calls: unknown[] } {
  const calls: unknown[] = [];
  const fn = (async (params) => {
    calls.push(params);
    const q = normalizeTitle(params.query);
    return catalog.filter((m) => {
      const y = Number(m.release_date?.slice(0, 4));
      if (params.primaryReleaseYear && y !== params.primaryReleaseYear) return false;
      if (params.year && Math.abs(y - params.year) > 1) return false;
      return normalizeTitle(m.title).includes(q) || normalizeTitle(m.original_title ?? '').includes(q);
    });
  }) as SearchFn & { calls: unknown[] };
  fn.calls = calls;
  return fn;
}

describe('normalizeTitle', () => {
  it.each([
    ['Amélie', 'amelie'],
    ['Tom & Jerry', 'tom and jerry'],
    ["Schindler's List", 'schindlers list'],
    ['  Girl,   Interrupted ', 'girl interrupted'],
    ['千と千尋の神隠し', '千と千尋の神隠し'],
  ])('%s -> %s', (input, out) => expect(normalizeTitle(input)).toBe(out));
});

describe('scoreCandidate', () => {
  it('judul + tahun persis = 1', () => {
    expect(scoreCandidate({ name: 'Parasite', year: 2019 }, movie(1, 'Parasite', '2019-05-30'))).toBe(1);
  });
  it('original_title juga dihitung', () => {
    expect(scoreCandidate({ name: 'Le Fabuleux Destin d’Amélie Poulain', year: 2001 }, movie(2, 'Amélie', '2001-04-25', { original_title: "Le Fabuleux Destin d'Amélie Poulain" }))).toBe(1);
  });
  it('tahun beda jauh bikin skor turun di bawah ambang', () => {
    expect(scoreCandidate({ name: 'Parasite', year: 2019 }, movie(3, 'Parasite', '1982-01-01'))).toBeLessThan(0.85);
  });
});

describe('matchOne', () => {
  const catalog = [
    movie(496243, 'Parasite', '2019-05-30', { vote_count: 20000 }),
    movie(9999, 'Parasite', '1982-03-12', { vote_count: 50 }),
    movie(194, 'Amélie', '2001-04-25', { original_title: "Le Fabuleux Destin d'Amélie Poulain" }),
    movie(1, 'Fallen Angels', '1995-09-06'),
    movie(2, 'Fallen Angels', '1995-11-01', { vote_count: 5 }),
    movie(3, 'Late Release', '2021-01-15'),
  ];

  it('judul + tahun persis langsung ketemu di pencarian pertama', async () => {
    const search = fakeSearch(catalog);
    const r = await matchOne({ name: 'Parasite', year: 2019 }, search);
    expect(r).toMatchObject({ status: 'matched', tmdbId: 496243, score: 1 });
    expect(search.calls).toHaveLength(1);
  });

  it('seri skor -> pilih yang vote-nya lebih banyak', async () => {
    const r = await matchOne({ name: 'Fallen Angels', year: 1995 }, fakeSearch(catalog));
    expect(r.tmdbId).toBe(1);
  });

  it('beda setahun (rilis festival vs bioskop) masih ketemu lewat pencarian kedua', async () => {
    const search = fakeSearch(catalog);
    const r = await matchOne({ name: 'Late Release', year: 2020 }, search);
    expect(r).toMatchObject({ status: 'matched', tmdbId: 3 });
    expect(search.calls).toHaveLength(2);
  });

  it('nggak ada yang cocok (mis. serial TV) -> needs_review, bukan ditebak', async () => {
    const r = await matchOne({ name: 'Mouse', year: 2021 }, fakeSearch(catalog));
    expect(r).toEqual({ name: 'Mouse', year: 2021, status: 'needs_review', tmdbId: null, score: null });
  });
});

describe('matchFilms', () => {
  const catalog = [movie(496243, 'Parasite', '2019-05-30'), movie(129, 'Spirited Away', '2001-07-20')];

  it('pakai cache, judul dobel cuma dicari sekali, hasil disimpan ke cache, urutan sesuai input', async () => {
    const search = fakeSearch(catalog);
    const store = new Map<string, { tmdbId: number | null; status: 'matched' | 'needs_review'; score: number | null }>([
      [cacheKey('spirited away', 2001), { tmdbId: 129, status: 'matched', score: 1 }],
    ]);
    const cache: MatchCache = {
      get: vi.fn(async () => new Map(store)),
      set: vi.fn(async (rows) => {
        for (const { titleKey, year, result } of rows) store.set(cacheKey(titleKey, year), result);
      }),
    };

    const results = await matchFilms(
      [
        { name: 'Parasite', year: 2019 },
        { name: 'Spirited Away', year: 2001 },
        { name: 'parasite', year: 2019 },
        { name: 'Unknown Thing', year: 2000 },
      ],
      { search, cache },
    );

    expect(results.map((r) => [r.name, r.status, r.tmdbId])).toEqual([
      ['Parasite', 'matched', 496243],
      ['Spirited Away', 'matched', 129],
      ['parasite', 'matched', 496243],
      ['Unknown Thing', 'needs_review', null],
    ]);
    // Parasite dicari 1x (bukan 2x), Spirited Away dari cache (0x), Unknown 3 percobaan.
    expect(search.calls.filter((c) => (c as { query: string }).query.toLowerCase() === 'parasite')).toHaveLength(1);
    expect(search.calls.some((c) => (c as { query: string }).query === 'Spirited Away')).toBe(false);
    expect(cache.set).toHaveBeenCalledOnce();
    expect(store.get(cacheKey('unknown thing', 2000))?.status).toBe('needs_review');
  });
});
