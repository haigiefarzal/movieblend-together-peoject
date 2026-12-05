import { describe, expect, it, vi } from 'vitest';
import type { TmdbMovie } from './client';
import { cacheKey, canonicalTitle, matchFilms, matchOne, normalizeTitle, scoreCandidate, type CachedMatch, type MatchCache, type SearchFn } from './match';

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
      // Kayak TMDB asli: judul utama, judul asli, atau judul yang kesebut di query (TMDB juga nyari judul alternatif).
      const t = normalizeTitle(m.title);
      return t.includes(q) || q.includes(t) || normalizeTitle(m.original_title ?? '').includes(q);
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
    expect(r).toEqual({ name: 'Mouse', year: 2021, status: 'needs_review', tmdbId: null, tvId: null, score: null });
  });
});

describe('matchFilms', () => {
  const catalog = [movie(496243, 'Parasite', '2019-05-30'), movie(129, 'Spirited Away', '2001-07-20')];

  it('pakai cache, judul dobel cuma dicari sekali, hasil disimpan ke cache, urutan sesuai input', async () => {
    const search = fakeSearch(catalog);
    const store = new Map<string, CachedMatch>([
      [cacheKey('spirited away', 2001), { tmdbId: 129, tvId: null, status: 'matched', score: 1 }],
    ]);
    const cache: MatchCache = {
      get: vi.fn(async () => new Map(store)),
      set: vi.fn(async (rows) => {
        for (const { titleKey, year, result } of rows) store.set(cacheKey(titleKey, year), { ...result });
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
    // "Perlu dicek" nggak disimpan ke cache bersama.
    expect(store.has(cacheKey('unknown thing', 2000))).toBe(false);
    expect(store.get(cacheKey('parasite', 2019))?.status).toBe('matched');
  });
});

/** TV palsu: sama kayak fakeSearch tapi pakai firstAirDateYear. */
function fakeTv(catalog: TmdbMovie[]) {
  const calls: unknown[] = [];
  const fn = async (params: { query: string; firstAirDateYear?: number }) => {
    calls.push(params);
    const q = normalizeTitle(params.query);
    return catalog.filter(
      (m) =>
        (!params.firstAirDateYear || Number(m.release_date?.slice(0, 4)) === params.firstAirDateYear) &&
        normalizeTitle(m.title).includes(q),
    );
  };
  return Object.assign(fn, { calls });
}

describe('serial TV & judul alternatif (kasus nyata dari export Letterboxd)', () => {
  const movies = [
    movie(496243, 'Parasite', '2019-05-30', { vote_count: 20000 }),
    movie(504, 'Monster', '2003-11-16', { vote_count: 2685 }),
    movie(900001, 'MOUSE', '2021-06-01', { vote_count: 0 }),
    movie(51739, 'Arrietty', '2010-07-17', { vote_count: 3000, original_title: '借りぐらしのアリエッティ' }),
    movie(777, 'Gie', '2005-07-14', { vote_count: 19 }),
  ];
  const tvs = [
    movie(30981, 'Monster', '2004-04-07', { vote_count: 883 }),
    movie(110356, 'Mouse', '2021-03-03', { vote_count: 347 }),
    movie(42509, 'Steins;Gate', '2011-04-06', { vote_count: 1042 }),
  ];
  const alt: Record<number, string[]> = { 51739: ['The Secret World of Arrietty', 'Arrietty the Borrower'] };
  const deps = () => ({
    search: fakeSearch(movies),
    searchTv: fakeTv(tvs),
    alternativeTitles: vi.fn(async (id: number) => alt[id] ?? []),
  });

  it('film populer yang cocok persis nggak dicek ke katalog TV', async () => {
    const d = deps();
    expect(await matchOne({ name: 'Parasite', year: 2019 }, d)).toMatchObject({ status: 'matched', tmdbId: 496243 });
    expect(d.searchTv.calls).toHaveLength(0);
  });

  it('Mouse (2021): film 0 vote vs drama TV populer, skor sama -> serial TV', async () => {
    expect(await matchOne({ name: 'Mouse', year: 2021 }, deps())).toMatchObject({ status: 'tv', tvId: 110356, tmdbId: null });
  });

  it('Monster (2004): film 2003 (beda setahun) kalah dari anime 2004 yang persis -> serial TV', async () => {
    expect(await matchOne({ name: 'Monster', year: 2004 }, deps())).toMatchObject({ status: 'tv', tvId: 30981 });
  });

  it('Steins;Gate: nggak ada filmnya -> serial TV, bukan "perlu dicek"', async () => {
    expect(await matchOne({ name: 'Steins;Gate', year: 2011 }, deps())).toMatchObject({ status: 'tv', tvId: 42509 });
  });

  it('The Secret World of Arrietty: ketemu lewat judul alternatif', async () => {
    const d = deps();
    expect(await matchOne({ name: 'The Secret World of Arrietty', year: 2010 }, d)).toMatchObject({
      status: 'matched',
      tmdbId: 51739,
      score: 1,
    });
    expect(d.alternativeTitles).toHaveBeenCalledWith(51739);
  });

  it('film niche yang vote-nya sedikit tapi nggak ada serial TV-nya tetap film', async () => {
    expect(await matchOne({ name: 'Gie', year: 2005 }, deps())).toMatchObject({ status: 'matched', tmdbId: 777 });
  });

  it('hasil tv disimpan & dibaca balik dari cache', async () => {
    const store = new Map<string, CachedMatch>();
    const cache: MatchCache = {
      get: async () => new Map(store),
      set: async (rows) => {
        for (const { titleKey, year, result } of rows) store.set(cacheKey(titleKey, year), { ...result });
      },
    };
    await matchFilms([{ name: 'Mouse', year: 2021 }], { ...deps(), cache });
    const again = await matchFilms([{ name: 'Mouse', year: 2021 }], { search: fakeSearch([]), cache });
    expect(again[0]).toMatchObject({ status: 'tv', tvId: 110356 });
  });
});

describe('cache bersama nggak bisa diracuni (security review A6)', () => {
  const catalog = [movie(496243, 'Parasite', '2019-05-30', { vote_count: 20000 })];
  const memoryCache = (store: Map<string, CachedMatch>): MatchCache => ({
    get: async () => new Map(store),
    set: async (rows) => {
      for (const { titleKey, year, result } of rows) store.set(cacheKey(titleKey, year), { ...result });
    },
  });

  it('bentuk kanonik: huruf "aneh" jadi huruf biasa, karakter tak kelihatan dibuang', () => {
    expect(canonicalTitle('𝐏𝐚𝐫𝐚𝐬𝐢𝐭𝐞')).toBe('Parasite');
    expect(canonicalTitle('Ｐａｒａｓｉｔｅ')).toBe('Parasite');
    expect(canonicalTitle('Para\uFE0Fsi\u200Bte\u034F')).toBe('Parasite');
    expect(canonicalTitle('Amélie')).toBe('Amélie');
    expect(canonicalTitle('Ⓟarasite')).toBe('Parasite');
    expect(canonicalTitle('ﬁlm')).toBe('film');
    // Angka khusus nggak diubah (kasus nyata: 8½ di export Letterboxd).
    expect(canonicalTitle('8½')).toBe('8½');
    expect(canonicalTitle('Alien³')).toBe('Alien³');
    expect(canonicalTitle('千と千尋の神隠し')).toBe('千と千尋の神隠し');
  });

  it('judul versi aneh dicari ke TMDB pakai bentuk kanonik -> tetap ketemu, bukan "perlu dicek"', async () => {
    const search = fakeSearch(catalog);
    const store = new Map<string, CachedMatch>();
    const [r] = await matchFilms([{ name: '𝐏𝐚𝐫𝐚𝐬𝐢𝐭𝐞', year: 2019 }], { search, cache: memoryCache(store) });
    expect(r).toMatchObject({ status: 'matched', tmdbId: 496243 });
    expect((search.calls[0] as { query: string }).query).toBe('Parasite');
  });

  it('input yang gagal nggak nempel di cache: user berikutnya tetap dapet hasil benar', async () => {
    const store = new Map<string, CachedMatch>();
    const cache = memoryCache(store);
    // Penyerang: varian yang nggak ketemu di TMDB (search palsu balikin kosong).
    const [bad] = await matchFilms([{ name: 'Par\u0336asite', year: 2019 }], { search: fakeSearch([]), cache });
    expect(bad!.status).toBe('needs_review');
    expect(store.size).toBe(0);
    // User biasa sesudahnya.
    const [good] = await matchFilms([{ name: 'Parasite', year: 2019 }], { search: fakeSearch(catalog), cache });
    expect(good).toMatchObject({ status: 'matched', tmdbId: 496243 });
  });

  it('cache lama berstatus "perlu dicek" dicari ulang', async () => {
    const store = new Map<string, CachedMatch>([[cacheKey('parasite', 2019), { tmdbId: null, tvId: null, status: 'needs_review', score: null }]]);
    const search = fakeSearch(catalog);
    const [r] = await matchFilms([{ name: 'Parasite', year: 2019 }], { search, cache: memoryCache(store) });
    expect(r!.status).toBe('matched');
    expect(search.calls.length).toBeGreaterThan(0);
  });
});
