import type { Shelves } from '@/lib/types';

export interface FilmText {
  title: string;
  overview: string | null;
}

/**
 * Isi sinopsis (bahasa pengguna, fallback en-US) ke rak. Judul kartu tetap judul Letterboxd kalau ada;
 * selain itu judul TMDB en-US (docs/recs.md), jadi `film.title` nggak diganti.
 */
export function hydrateShelves(shelves: Shelves, texts: ReadonlyMap<number, FilmText>, fallback: ReadonlyMap<number, FilmText>): Shelves {
  const fill = <T extends { film: { tmdbId: number }; synopsis: string }>(rec: T): T => ({
    ...rec,
    synopsis: texts.get(rec.film.tmdbId)?.overview || fallback.get(rec.film.tmdbId)?.overview || '',
  });
  return {
    watchTogether: shelves.watchTogether.map(fill),
    oneHasSeen: shelves.oneHasSeen.map(fill),
    comingSoon: shelves.comingSoon.map(fill),
    seenTogether: shelves.seenTogether,
  };
}

/** Semua film di rak yang butuh sinopsis. */
export function shelfFilmIds(shelves: Shelves): number[] {
  return [...new Set([...shelves.watchTogether, ...shelves.oneHasSeen, ...shelves.comingSoon].map((r) => r.film.tmdbId))];
}
