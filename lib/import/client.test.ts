import { describe, expect, it, vi } from 'vitest';
import { buildZip } from '@/tests/fixtures/letterboxd';
import { importZip, ImportRequestError } from './client';

function fakeApi(ids: Record<string, number>, tv: string[] = []) {
  const bodies: { url: string; body: unknown }[] = [];
  const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    bodies.push({ url, body });
    if (url === '/api/import/match') {
      return Response.json({
        results: body.films.map((f: { name: string; year: number | null }) =>
          ids[f.name]
            ? { ...f, status: 'matched', tmdbId: ids[f.name] }
            : tv.includes(f.name)
              ? { ...f, status: 'tv', tmdbId: null }
              : { ...f, status: 'needs_review', tmdbId: null },
        ),
      });
    }
    return Response.json({ saved: body.watches.length, unknownFilms: [], unlocked: ['critic-eye-glasses'] });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, bodies };
}

describe('importZip', () => {
  it('parse -> match (judul+tahun aja) -> simpan (tmdbId+rating+tanggal)', async () => {
    const api = fakeApi({ Parasite: 496243, 'Girl, Interrupted': 3558, 'Amélie': 194, 'Diary Only': 7 });
    const stages: string[] = [];
    const summary = await importZip(buildZip(), { fetchImpl: api.fetchImpl, onProgress: (s) => stages.push(s) });

    expect(summary).toMatchObject({ films: 5, matched: 4, saved: 4, tv: [], needsReview: [{ name: 'Unrated Film', year: 2020 }] });
    expect(summary.matchRate).toBeCloseTo(0.8);
    expect(summary.unlocked).toEqual(['critic-eye-glasses']);
    expect(stages).toContain('done');

    const match = api.bodies.find((b) => b.url === '/api/import/match')!.body as { films: Record<string, unknown>[] };
    // Ke endpoint match cuma judul + tahun; rating/like/tanggal nggak ikut.
    expect(Object.keys(match.films[0]!).sort()).toEqual(['name', 'year']);

    const save = api.bodies.find((b) => b.url === '/api/import/watches')!.body as { source: string; watches: Record<string, unknown>[] };
    expect(save.source).toBe('zip');
    expect(save.watches.find((w) => w.tmdbId === 496243)).toEqual({
      tmdbId: 496243,
      rating: 4.5,
      liked: false,
      watchedOn: '2025-02-28',
      watchCount: 2,
      letterboxdTitle: 'Parasite',
    });
  });

  it('serial TV dipisah dari "perlu dicek" dan nggak dihitung di persen film', async () => {
    const api = fakeApi({ Parasite: 496243, 'Girl, Interrupted': 3558, 'Amélie': 194 }, ['Diary Only']);
    const summary = await importZip(buildZip(), { fetchImpl: api.fetchImpl });
    expect(summary).toMatchObject({
      films: 5,
      matched: 3,
      tv: [{ name: 'Diary Only', year: 2010 }],
      needsReview: [{ name: 'Unrated Film', year: 2020 }],
    });
    expect(summary.matchRate).toBeCloseTo(3 / 4);
  });

  it('kena 429: nunggu Retry-After lalu coba lagi (maks 2x), baru nyerah', async () => {
    const waits: number[] = [];
    const sleep = async (ms: number) => void waits.push(ms);
    let calls = 0;
    const api = fakeApi({ Parasite: 496243 });
    const flaky = vi.fn(async (url: string, init: RequestInit) => {
      calls++;
      if (calls === 1) return Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '7' } });
      return api.fetchImpl(url, init);
    }) as unknown as typeof fetch;
    await importZip(buildZip(), { fetchImpl: flaky, sleep });
    expect(waits).toEqual([7000]);

    const always = vi.fn(async () => Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '999' } })) as unknown as typeof fetch;
    waits.length = 0;
    await expect(importZip(buildZip(), { fetchImpl: always, sleep })).rejects.toEqual(new ImportRequestError(429, 'rate_limited'));
    expect(waits).toEqual([60_000, 60_000]);
  });

  it('error dari server diteruskan dengan kodenya', async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: 'unauthorized' }, { status: 401 })) as unknown as typeof fetch;
    await expect(importZip(buildZip(), { fetchImpl })).rejects.toEqual(new ImportRequestError(401, 'unauthorized'));
  });
});
