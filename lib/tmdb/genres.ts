/** Genre film TMDB: id → slug. Nama tampilannya lewat messages: genre.<slug>. */
export const TMDB_GENRES: Readonly<Record<number, string>> = {
  28: 'action',
  12: 'adventure',
  16: 'animation',
  35: 'comedy',
  80: 'crime',
  99: 'documentary',
  18: 'drama',
  10751: 'family',
  14: 'fantasy',
  36: 'history',
  27: 'horror',
  10402: 'music',
  9648: 'mystery',
  10749: 'romance',
  878: 'scienceFiction',
  10770: 'tvMovie',
  53: 'thriller',
  10752: 'war',
  37: 'western',
};

export const HORROR = 27;

export function genreSlug(id: number): string | undefined {
  return TMDB_GENRES[id];
}
