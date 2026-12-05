import { describe, expect, it, vi } from 'vitest';
import { createTmdbClient, TMDB_CACHE_SECONDS, TmdbError } from './client';

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

describe('createTmdbClient', () => {
  it('kirim token sebagai Bearer + parameter tahun', async () => {
    const fetchImpl = vi.fn(async () => ok({ results: [{ id: 1, title: 'X', release_date: '2000-01-01' }] }));
    const tmdb = createTmdbClient({ token: 'secret', fetchImpl: fetchImpl as unknown as typeof fetch });
    const results = await tmdb.searchMovie({ query: 'X', primaryReleaseYear: 2000 });
    expect(results).toHaveLength(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.searchParams.get('primary_release_year')).toBe('2000');
    expect(url.searchParams.get('include_adult')).toBe('false');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret');
  });

  it('tiap jenis data di-cache Next dengan umur sendiri (rak blend berikutnya nggak nembak TMDB lagi)', async () => {
    const fetchImpl = vi.fn(async () => ok({ results: [] }));
    const tmdb = createTmdbClient({ token: 't', fetchImpl: fetchImpl as unknown as typeof fetch });
    await tmdb.recommendations(1);
    await tmdb.upcoming('ID');
    const inits = fetchImpl.mock.calls.map((call) => (call as unknown as [URL, RequestInit & { next?: { revalidate?: number } }])[1]);
    expect(inits.map((i) => [i.cache, i.next?.revalidate])).toEqual([
      ['force-cache', TMDB_CACHE_SECONDS.recommendations],
      ['force-cache', TMDB_CACHE_SECONDS.upcoming],
    ]);
    expect(TMDB_CACHE_SECONDS.upcoming).toBeLessThan(TMDB_CACHE_SECONDS.recommendations);
  });

  it('kena 429 -> tunggu Retry-After lalu coba lagi', async () => {
    const sleep = vi.fn(async () => {});
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '2' } }))
      .mockResolvedValueOnce(ok({ results: [] }));
    const tmdb = createTmdbClient({ token: 't', fetchImpl, sleep });
    await expect(tmdb.searchMovie({ query: 'X' })).resolves.toEqual([]);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it('401 langsung gagal tanpa retry', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 401 }));
    const tmdb = createTmdbClient({ token: 'bad', fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(tmdb.searchMovie({ query: 'X' })).rejects.toBeInstanceOf(TmdbError);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('searchTv dibentuk kayak film (title, release_date)', async () => {
    const fetchImpl = vi.fn(async () =>
      ok({ results: [{ id: 42509, name: 'Steins;Gate', original_name: 'シュタインズ・ゲート', first_air_date: '2011-04-06', vote_count: 1042 }] }),
    );
    const tmdb = createTmdbClient({ token: 't', fetchImpl: fetchImpl as unknown as typeof fetch });
    const [tv] = await tmdb.searchTv({ query: 'Steins;Gate', firstAirDateYear: 2011 });
    expect(tv).toMatchObject({ id: 42509, title: 'Steins;Gate', original_title: 'シュタインズ・ゲート', release_date: '2011-04-06' });
    const [url] = fetchImpl.mock.calls[0] as unknown as [URL];
    expect(url.pathname).toBe('/3/search/tv');
    expect(url.searchParams.get('first_air_date_year')).toBe('2011');
  });

  it('alternativeTitles balikin daftar judul', async () => {
    const fetchImpl = vi.fn(async () => ok({ id: 51739, titles: [{ iso_3166_1: 'US', title: 'The Secret World of Arrietty', type: '' }] }));
    const tmdb = createTmdbClient({ token: 't', fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(tmdb.alternativeTitles(51739)).resolves.toEqual(['The Secret World of Arrietty']);
  });
});
