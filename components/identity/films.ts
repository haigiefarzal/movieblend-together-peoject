/**
 * Film di koleksi kostum film (docs/film-costumes.md): slug film (kolom `items.film`) → key judul di
 * `messages` (`wardrobe.film.titles.<key>`) + tahun rilis. Judul film = nama diri, en & id sama.
 * Urutan di sini = urutan grup di tab Film. Film yang nggak ada di sini nggak ditampilin (tes ngecek migration).
 */
export const FILMS = {
  'fight-club': { key: 'fightClub', year: 1999 },
  'little-miss-sunshine': { key: 'littleMissSunshine', year: 2006 },
  'justice-league': { key: 'justiceLeague', year: 2017 },
} as const satisfies Record<string, { key: string; year: number }>;

export type FilmSlug = keyof typeof FILMS;

export const filmInfo = (slug: string): { key: string; year: number } | null => (Object.hasOwn(FILMS, slug) ? FILMS[slug as FilmSlug] : null);
