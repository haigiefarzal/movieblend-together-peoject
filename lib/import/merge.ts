import type { Watch } from '@/lib/types';

/**
 * Gabungin tontonan dari RSS dan ZIP per TMDB ID.
 * ZIP menang karena lebih lengkap (rating terkini, semua like); RSS ngisi yang kosong
 * dan bisa bawa tontonan yang lebih baru dari export ZIP.
 */
export function mergeWatches(zip: readonly Watch[], rss: readonly Watch[]): Watch[] {
  const merged = new Map<number, Watch>();
  for (const w of rss) merged.set(w.film.tmdbId, { ...w, film: { ...w.film } });
  for (const w of zip) {
    const prev = merged.get(w.film.tmdbId);
    if (!prev) {
      merged.set(w.film.tmdbId, { ...w, film: { ...w.film } });
      continue;
    }
    merged.set(w.film.tmdbId, {
      film: { ...prev.film, ...w.film, letterboxdTitle: w.film.letterboxdTitle ?? prev.film.letterboxdTitle },
      rating: w.rating ?? prev.rating,
      liked: Boolean(w.liked || prev.liked),
      watchedOn: latest(w.watchedOn, prev.watchedOn),
    });
  }
  return [...merged.values()];
}

function latest(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}
