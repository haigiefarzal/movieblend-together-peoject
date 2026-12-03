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
    expect(result).toEqual({ enriched: 1, failed: [3] });
    expect(save).toHaveBeenCalledWith([expect.objectContaining({ tmdb_id: 2 })]);
  });
});
