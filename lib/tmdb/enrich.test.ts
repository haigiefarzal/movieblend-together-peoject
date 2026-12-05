import { describe, expect, it, vi } from 'vitest';
import type { TmdbMovieDetails } from './client';
import { detailsToFilmRow, rowToFeatures } from './details';
import { enrichMissing } from './enrich';

const details = (id: number): TmdbMovieDetails => ({
  id,
  title: `Film ${id}`,
  release_date: '1997-12-20',
  original_language: 'ja',
  vote_count: 4000,
  vote_average: 7.9,
  runtime: 81,
  genres: [{ id: 16 }, { id: 27 }],
  production_countries: [{ iso_3166_1: 'jp' }],
  production_companies: [{ id: 10342 }],
  credits: { crew: [{ id: 5, name: 'Satoshi Kon', job: 'Director' }, { id: 6, name: 'X', job: 'Writer' }] },
  keywords: { keywords: Array.from({ length: 20 }, (_, i) => ({ id: i + 1 })) },
});

describe('data film dari TMDB', () => {
  it('detail -> baris films: sutradara, negara (huruf besar), maks 15 keyword', () => {
    const row = detailsToFilmRow(details(10494));
    expect(row).toMatchObject({
      tmdb_id: 10494,
      year: 1997,
      director_ids: [5],
      director_names: ['Satoshi Kon'],
      country_codes: ['JP'],
      company_ids: [10342],
      genre_ids: [16, 27],
      runtime: 81,
    });
    expect(row.keyword_ids).toHaveLength(15);
    expect(rowToFeatures({ ...row, poster_path: null, original_language: 'ja' })).toMatchObject({ tmdbId: 10494, language: 'ja', directorIds: [5] });
  });

  it('cuma film yang belum lengkap yang diambil; gagal dicatat, sisanya tetap disimpan', async () => {
    const movieDetails = vi.fn(async (id: number) => {
      if (id === 3) throw new Error('404');
      return details(id);
    });
    const save = vi.fn(async () => {});
    const result = await enrichMissing([1, 2, 3, 2], { tmdb: { movieDetails }, missing: async (ids) => ids.filter((i) => i !== 1), save });
    expect(movieDetails).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ enriched: 1, failed: [3], skipped: 0 });
    expect(save).toHaveBeenCalledWith([expect.objectContaining({ tmdb_id: 2 })]);
  });

  it('film dewasa (adult di TMDB) nggak pernah masuk katalog', async () => {
    const movieDetails = vi.fn(async (id: number) => ({ ...details(id), adult: id === 2 }));
    const save = vi.fn(async () => {});
    const result = await enrichMissing([1, 2], { tmdb: { movieDetails }, missing: async (ids) => ids, save });
    expect(result).toEqual({ enriched: 1, failed: [2], skipped: 0 });
    expect(save).toHaveBeenCalledWith([expect.objectContaining({ tmdb_id: 1 })]);
  });

  it('disimpan per batch begitu kekumpul (fungsi kepotong timeout = yang udah keambil tetap ada)', async () => {
    const ids = Array.from({ length: 120 }, (_, i) => i + 1);
    const saved: number[] = [];
    const save = vi.fn(async (rows: { tmdb_id: number }[]) => {
      saved.push(rows.length);
    });
    const result = await enrichMissing(ids, { tmdb: { movieDetails: async (id) => details(id) }, missing: async (x) => x, save, batchSize: 50 });
    expect(saved).toEqual([50, 50, 20]);
    expect(result).toEqual({ enriched: 120, failed: [], skipped: 0 });
  });

  it('deadline: lewat batas = sisa dilewati, yang udah keambil tetap disimpan', async () => {
    let clock = 0;
    const movieDetails = vi.fn(async (id: number) => {
      clock += 10;
      return details(id);
    });
    const save = vi.fn(async () => {});
    const result = await enrichMissing(
      Array.from({ length: 10 }, (_, i) => i + 1),
      { tmdb: { movieDetails }, missing: async (x) => x, save, concurrency: 1, deadline: 30, now: () => clock },
    );
    expect(result).toEqual({ enriched: 3, failed: [], skipped: 7 });
    expect(movieDetails).toHaveBeenCalledTimes(3);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('tahun di luar constraint films.year (1870..2100) = null, bukan bikin upsert gagal', () => {
    expect(detailsToFilmRow({ ...details(1), release_date: '2115-01-01' }).year).toBeNull();
    expect(detailsToFilmRow({ ...details(1), release_date: '1869-12-31' }).year).toBeNull();
    expect(detailsToFilmRow({ ...details(1), release_date: '1895-12-28' }).year).toBe(1895);
  });
});
