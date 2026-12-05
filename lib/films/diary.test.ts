import { describe, expect, it } from 'vitest';
import { diaryStats, paginate, parsePage, parseSort, sortDiary, type DiaryFilm } from './diary';

const film = (tmdbId: number, over: Partial<DiaryFilm> = {}): DiaryFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  year: 2000,
  posterPath: `/p${tmdbId}.jpg`,
  rating: null,
  liked: false,
  watchedOn: null,
  watchCount: 1,
  addedAt: '2026-12-01T00:00:00Z',
  ...over,
});

const ids = (films: DiaryFilm[]) => films.map((f) => f.tmdbId);

describe('parseSort / parsePage', () => {
  it('nilai aneh balik ke default', () => {
    expect(parseSort('rating')).toBe('rating');
    expect(parseSort('drop table')).toBe('recent');
    expect(parseSort(['title'])).toBe('recent');
    expect(parsePage('3')).toBe(3);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('-2')).toBe(1);
    expect(parsePage('1e9')).toBe(1);
    expect(parsePage(undefined)).toBe(1);
  });
});

describe('sortDiary', () => {
  const films = [
    film(1, { title: 'Zodiac', year: 2007, rating: 4, watchedOn: '2026-01-05' }),
    film(2, { title: 'alien', year: 1979, rating: null, watchedOn: null, addedAt: '2026-12-03T00:00:00Z' }),
    film(3, { title: 'Arrival', year: null, rating: 5, watchedOn: '2026-03-01' }),
    film(4, { title: 'Ébauche', year: 2007, rating: 4, watchedOn: '2025-12-31' }),
  ];

  it('terakhir ditonton: tanggal terbaru dulu, tanpa tanggal di belakang', () => {
    expect(ids(sortDiary(films, 'recent'))).toEqual([3, 1, 4, 2]);
  });

  it('rating: tertinggi dulu, seri pakai tanggal, nggak dirating di belakang', () => {
    expect(ids(sortDiary(films, 'rating'))).toEqual([3, 1, 4, 2]);
  });

  it('tahun rilis: terbaru dulu, seri pakai judul, tahun kosong di belakang', () => {
    expect(ids(sortDiary(films, 'release'))).toEqual([4, 1, 2, 3]);
  });

  it('judul: abaikan huruf besar/kecil & aksen', () => {
    expect(ids(sortDiary(films, 'title'))).toEqual([2, 3, 4, 1]);
  });

  it('nggak ngubah array aslinya', () => {
    const before = ids(films);
    sortDiary(films, 'title');
    expect(ids(films)).toEqual(before);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 150 }, (_, i) => i);

  it('potong per halaman + jepit halaman di luar jangkauan', () => {
    expect(paginate(items, 1, 72)).toMatchObject({ page: 1, pages: 3, total: 150 });
    expect(paginate(items, 3, 72).items).toEqual(items.slice(144));
    expect(paginate(items, 99, 72).page).toBe(3);
    expect(paginate([], 5, 72)).toEqual({ items: [], page: 1, pages: 1, total: 0 });
  });
});

describe('diaryStats', () => {
  it('rata-rata cuma dari yang dirating', () => {
    expect(diaryStats([film(1, { rating: 4, liked: true }), film(2, { rating: 3.5 }), film(3)])).toEqual({ total: 3, rated: 2, average: 3.8, liked: 1 });
    expect(diaryStats([film(1)]).average).toBeNull();
  });
});
