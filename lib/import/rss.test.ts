import { describe, expect, it } from 'vitest';
import { SAMPLE_RSS } from '@/tests/fixtures/letterboxd';
import { letterboxdUsername, parseRss } from './rss';

describe('parseRss', () => {
  const result = parseRss(SAMPLE_RSS);

  it('ambil TMDB ID, judul, tahun, rating, like, tanggal; entri dobel digabung', () => {
    expect(result.watches).toEqual([
      {
        film: { tmdbId: 496243, title: 'Parasite', year: 2019, letterboxdTitle: 'Parasite' },
        rating: 5,
        liked: true,
        watchedOn: '2025-02-28',
      },
      {
        film: { tmdbId: 587807, title: 'Tom & Jerry', year: 2021, letterboxdTitle: 'Tom & Jerry' },
        rating: undefined,
        liked: false,
        watchedOn: '2025-03-05',
      },
    ]);
  });

  it('entri tanpa tmdb:movieId (mis. serial TV) dilewati', () => {
    expect(result.skipped).toBe(1);
  });

  it('list dipisah buat verifikasi', () => {
    expect(result.lists).toEqual([{ title: 'mb-7k2q', link: 'https://letterboxd.com/someone/list/mb-7k2q/' }]);
  });

  it('feed kosong atau tanpa item nggak error', () => {
    expect(parseRss('<rss><channel></channel></rss>')).toEqual({ watches: [], lists: [], skipped: 0 });
  });
});

describe('letterboxdUsername', () => {
  it.each(['someone', 'Some_One_99'])('%s valid', (u) => expect(letterboxdUsername.safeParse(u).success).toBe(true));
  it.each(['', 'a/b', '../etc', 'x?y=1', 'a'.repeat(31), 'space name'])('%s ditolak', (u) =>
    expect(letterboxdUsername.safeParse(u).success).toBe(false),
  );
});
