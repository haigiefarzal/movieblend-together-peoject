import { describe, expect, it } from 'vitest';
import type { FilmFeatures } from '@/lib/engine/types';
import { evaluateUnlocks, maxWatchedInWeek, ruleValue } from './unlock';

const film = (id: number, genreIds: number[], year: number): FilmFeatures => ({
  tmdbId: id,
  title: `F${id}`,
  year,
  genreIds,
  directorIds: [],
  directorNames: [],
  countryCodes: [],
  keywordIds: [],
  companyIds: [],
  language: 'en',
  voteCount: 1,
});
const catalog = new Map([
  [1, film(1, [27], 1978)],
  [2, film(2, [27, 53], 1999)],
  [3, film(3, [18], 2005)],
  [4, film(4, [16], 2013)],
  [5, film(5, [27], 2022)],
]);
const watches = [
  { tmdbId: 1, rating: 4.5, watchedOn: '2025-01-01' },
  { tmdbId: 2, rating: 3, watchedOn: '2025-01-03' },
  { tmdbId: 3, rating: 4, watchedOn: '2025-01-07' },
  { tmdbId: 4, watchedOn: '2025-01-08' },
  { tmdbId: 5, rating: 5, watchedOn: '2025-03-01' },
];

describe('aturan unlock', () => {
  it('genre, rating >= 4, dekade, seminggu terbanyak', () => {
    expect(ruleValue('genre:27:watched', watches, catalog)).toBe(3);
    expect(ruleValue('rating4plus:count', watches, catalog)).toBe(3);
    expect(ruleValue('decades:distinct', watches, catalog)).toBe(5); // 1970, 1990, 2000, 2010, 2020
    expect(ruleValue('week:watched:max', watches, catalog)).toBe(3); // 3, 7, 8 Jan (1 Jan lewat 7 hari dari 8 Jan)
  });

  it('aturan aneh nggak pernah kebuka', () => {
    expect(ruleValue('genre:27:watched; drop table', watches, catalog)).toBeNull();
    const [p] = evaluateUnlocks([{ id: 'x', slug: 'x', unlockRule: 'weird', unlockTarget: 1 }], watches, catalog);
    expect(p).toMatchObject({ unlocked: false, current: 0 });
  });

  it('progres + sisa buat teks "tinggal N lagi"', () => {
    const [horror, critic] = evaluateUnlocks(
      [
        { id: 'h', slug: 'horror-gremlin-hoodie', unlockRule: 'genre:27:watched', unlockTarget: 3 },
        { id: 'c', slug: 'critic-eye-glasses', unlockRule: 'rating4plus:count', unlockTarget: 100 },
      ],
      watches,
      catalog,
    );
    expect(horror).toEqual({ itemId: 'h', slug: 'horror-gremlin-hoodie', current: 3, target: 3, unlocked: true, remaining: 0 });
    expect(critic).toMatchObject({ unlocked: false, remaining: 97 });
  });

  it('jendela 7 hari', () => {
    expect(maxWatchedInWeek([])).toBe(0);
    const ten = Array.from({ length: 10 }, (_, i) => ({ tmdbId: i, watchedOn: `2025-02-0${(i % 7) + 1}` }));
    expect(maxWatchedInWeek(ten)).toBe(10);
  });
});
