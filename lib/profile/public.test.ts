import { describe, expect, it } from 'vitest';
import type { FilmFeatures } from '@/lib/engine/types';
import { DEFAULT_LOADOUT, sanitizeLoadout, topFour } from './public';

const PREFIX = 'https://x.supabase.co/storage/v1/object/public/pfp/';

describe('loadout publik', () => {
  it('cuma key yang dikenal, slug valid, PFP cuma dari bucket kita', () => {
    const clean = sanitizeLoadout(
      {
        hair: 'bob',
        outfit: '<script>',
        skinTone: 'red',
        decoration: 'film-strip',
        pfp: { kind: 'upload', url: 'https://evil.example/x.png' },
        equipped: { face: 'critic-eye-glasses', hacker: 'x', handL: '../etc' },
        email: 'secret@example.com',
      },
      PREFIX,
    );
    expect(clean).toEqual({ ...DEFAULT_LOADOUT, hair: 'bob', decoration: 'film-strip', equipped: { face: 'critic-eye-glasses' } });
    expect(JSON.stringify(clean)).not.toContain('secret');
    expect(sanitizeLoadout({ pfp: { kind: 'headshot', url: `${PREFIX}u/a.webp` } }, PREFIX).pfp).toEqual({ kind: 'headshot', url: `${PREFIX}u/a.webp` });
    expect(sanitizeLoadout(null, PREFIX)).toEqual(DEFAULT_LOADOUT);
  });
});

describe('top 4', () => {
  const film = (id: number): FilmFeatures => ({ tmdbId: id, title: `F${id}`, year: 2000, genreIds: [], directorIds: [], directorNames: [], countryCodes: [], keywordIds: [], companyIds: [], language: 'en', voteCount: 1, posterPath: `/p${id}.jpg` });
  it('rating tertinggi -> like -> terbaru; cuma FilmRef (tanpa rating/tanggal)', () => {
    const catalog = new Map([1, 2, 3, 4, 5].map((id) => [id, film(id)]));
    const top = topFour(
      [
        { tmdbId: 1, rating: 3 },
        { tmdbId: 2, rating: 5, watchedOn: '2024-01-01' },
        { tmdbId: 3, rating: 5, watchedOn: '2025-01-01', title: 'Lb Title' },
        { tmdbId: 4, rating: 4, liked: true },
        { tmdbId: 5, rating: 4 },
        { tmdbId: 9, rating: 5 }, // nggak ada di katalog
      ],
      catalog,
    );
    expect(top.map((f) => f.tmdbId)).toEqual([3, 2, 4, 5]);
    expect(top[0]).toEqual({ tmdbId: 3, title: 'F3', year: 2000, letterboxdTitle: 'Lb Title', posterPath: '/p3.jpg' });
    expect(JSON.stringify(top)).not.toMatch(/rating|watchedOn/);
  });
});
