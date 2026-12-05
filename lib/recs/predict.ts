import { cosine, filmVector, type SparseVector } from '@/lib/engine/features';
import type { FilmFeatures } from '@/lib/engine/types';

/**
 * Prediksi seberapa suka satu orang sama satu film (0..1), dari DNA selera × fitur film,
 * dicampur sedikit nilai rata-rata TMDB biar film jelek nggak naik (docs/recs.md).
 */
export function predictLike(taste: SparseVector, film: FilmFeatures): number {
  const affinity = cosine(taste, filmVector(film)); // -1..1
  const fit = 1 / (1 + Math.exp(-6 * (affinity - 0.12)));
  const quality = typeof film.voteAverage === 'number' ? film.voteAverage / 10 : 0.6;
  return Math.min(1, Math.max(0, 0.8 * fit + 0.2 * quality));
}
