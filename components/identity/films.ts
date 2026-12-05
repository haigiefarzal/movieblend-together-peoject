/**
 * Film di koleksi kostum film (docs/film-costumes.md): slug film (kolom `items.film`) → key judul di
 * `messages` (`wardrobe.film.titles.<key>`) + tahun rilis. Judul film = nama diri, en & id sama.
 * Urutan di sini = urutan grup di tab Film. Film yang nggak ada di sini nggak ditampilin (tes ngecek migration).
 */
export const FILMS = {
  'fight-club': { key: 'fightClub', year: 1999 },
  'little-miss-sunshine': { key: 'littleMissSunshine', year: 2006 },
  'justice-league': { key: 'justiceLeague', year: 2017 },
  'into-the-spider-verse': { key: 'intoTheSpiderVerse', year: 2018 },
  'joker': { key: 'joker', year: 2019 },
  'avengers': { key: 'avengers', year: 2012 },
  'black-panther': { key: 'blackPanther', year: 2018 },
  'the-big-lebowski': { key: 'theBigLebowski', year: 1998 },
  'pulp-fiction': { key: 'pulpFiction', year: 1994 },
  'taxi-driver': { key: 'taxiDriver', year: 1976 },
  'a-clockwork-orange': { key: 'aClockworkOrange', year: 1971 },
  'the-royal-tenenbaums': { key: 'theRoyalTenenbaums', year: 2001 },
  'the-life-aquatic': { key: 'theLifeAquatic', year: 2004 },
  'breakfast-at-tiffanys': { key: 'breakfastAtTiffanys', year: 1961 },
  'drive': { key: 'drive', year: 2011 },
  'the-matrix': { key: 'theMatrix', year: 1999 },
  'kill-bill': { key: 'killBill', year: 2003 },
  'alien': { key: 'alien', year: 1979 },
  'la-la-land': { key: 'laLaLand', year: 2016 },
  'spirited-away': { key: 'spiritedAway', year: 2001 },
  'the-shining': { key: 'theShining', year: 1980 },
} as const satisfies Record<string, { key: string; year: number }>;

export type FilmSlug = keyof typeof FILMS;

export const filmInfo = (slug: string): { key: string; year: number } | null => (Object.hasOwn(FILMS, slug) ? FILMS[slug as FilmSlug] : null);
