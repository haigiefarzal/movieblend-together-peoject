import { describe, expect, it, vi } from 'vitest';

/** Review launch (Orang B tiruan/haigie, 5 Des): "Setuju" nggak boleh gagal / timeout gara-gara TMDB. */
const enrichFilms = vi.fn<(ids: readonly number[], opts?: { deadlineMs?: number }) => Promise<unknown>>();
vi.mock('@/lib/tmdb/details.server', () => ({ enrichFilms, loadCatalog: async () => new Map() }));
vi.mock('@/lib/ops/log.server', () => ({ logError: vi.fn() }));
const { supabaseBlendComputer } = await import('./compute.server');

const member = (tmdbIds: number[]) =>
  ({
    userId: 'u',
    username: 'x',
    region: null,
    locale: 'en',
    profile: { watches: tmdbIds.map((tmdbId) => ({ tmdbId, rating: 4, liked: false })) },
  }) as never;

describe('skor pas Setuju', () => {
  it('ngelengkapin film pakai batas waktu (bukan nunggu semua)', async () => {
    enrichFilms.mockResolvedValueOnce({ enriched: 0, failed: [], skipped: 0 });
    await supabaseBlendComputer().score(member([1, 2]), member([2, 3]), 'bestie');
    expect(enrichFilms).toHaveBeenCalledWith([1, 2, 2, 3], { deadlineMs: 15_000 });
  });

  it('TMDB / simpan katalog gagal: skor tetap dihitung dari data yang ada', async () => {
    enrichFilms.mockRejectedValueOnce(new Error('tmdb down'));
    const result = await supabaseBlendComputer().score(member([1, 2]), member([2, 3]), 'bestie');
    expect(typeof result.score).toBe('number');
  });
});
