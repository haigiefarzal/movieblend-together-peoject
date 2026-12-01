import { describe, expect, it } from 'vitest';
import { matchRequest, watchesRequest } from './schemas';

describe('schema API import', () => {
  it('match cuma nerima judul + tahun (field lain ditolak)', () => {
    expect(matchRequest.safeParse({ films: [{ name: 'Parasite', year: 2019 }] }).success).toBe(true);
    expect(matchRequest.safeParse({ films: [{ name: 'Parasite', year: 2019, rating: 5 }] }).success).toBe(false);
    expect(matchRequest.safeParse({ films: [] }).success).toBe(false);
    expect(matchRequest.safeParse({ films: Array.from({ length: 101 }, () => ({ name: 'x', year: null })) }).success).toBe(false);
  });

  it('watches: rating 0.5–5 kelipatan 0.5, tanggal ISO, nggak boleh ada user_id dari client', () => {
    const ok = { source: 'zip', watches: [{ tmdbId: 1, rating: 4.5, liked: true, watchedOn: '2025-01-08' }] };
    expect(watchesRequest.safeParse(ok).success).toBe(true);
    for (const bad of [
      { tmdbId: 1, rating: 4.3 },
      { tmdbId: 1, rating: 0 },
      { tmdbId: 1, watchedOn: '08/01/2025' },
      { tmdbId: -1 },
      { tmdbId: 1, userId: 'someone-else' },
    ]) {
      expect(watchesRequest.safeParse({ source: 'zip', watches: [bad] }).success, JSON.stringify(bad)).toBe(false);
    }
  });
});
