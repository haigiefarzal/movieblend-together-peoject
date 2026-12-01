import { describe, expect, it, vi } from 'vitest';
import { createTmdbClient, TmdbError } from './client';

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
});
