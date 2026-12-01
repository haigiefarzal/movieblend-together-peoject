import { describe, expect, it } from 'vitest';
import type { Watch } from '@/lib/types';
import { mergeWatches } from './merge';

const film = (tmdbId: number, title = `Film ${tmdbId}`) => ({ tmdbId, title, year: 2000 });

describe('mergeWatches', () => {
  it('ZIP menang, RSS ngisi yang kosong, tanggal terbaru dipakai', () => {
    const zip: Watch[] = [{ film: { ...film(1), letterboxdTitle: 'Zip Title' }, rating: 4, liked: false, watchedOn: '2024-01-01' }];
    const rss: Watch[] = [
      { film: film(1), rating: 2, liked: true, watchedOn: '2025-05-05' },
      { film: film(2), rating: 3, liked: false, watchedOn: '2025-01-01' },
    ];
    const merged = mergeWatches(zip, rss);
    expect(merged).toHaveLength(2);
    expect(merged.find((w) => w.film.tmdbId === 1)).toEqual({
      film: { ...film(1), letterboxdTitle: 'Zip Title' },
      rating: 4,
      liked: true,
      watchedOn: '2025-05-05',
    });
    expect(merged.find((w) => w.film.tmdbId === 2)?.rating).toBe(3);
  });

  it('rating kosong di ZIP diisi dari RSS', () => {
    const merged = mergeWatches([{ film: film(1), liked: false }], [{ film: film(1), rating: 3.5, liked: false }]);
    expect(merged[0]?.rating).toBe(3.5);
  });
});
