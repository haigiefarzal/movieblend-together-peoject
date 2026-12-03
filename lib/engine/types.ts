/** Tipe internal mesin skor. Kontrak keluar tetap BlendResult di lib/types.ts. */

/** Film yang udah diperkaya dari TMDB (tabel films). */
export interface FilmFeatures {
  tmdbId: number;
  title: string;
  year: number | null;
  genreIds: number[];
  directorIds: number[];
  directorNames: string[];
  countryCodes: string[];
  keywordIds: number[];
  companyIds: number[];
  language: string | null;
  voteCount: number | null;
  voteAverage?: number | null;
  posterPath?: string | null;
  runtime?: number | null;
  collectionId?: number | null;
}

export interface EngineWatch {
  tmdbId: number;
  rating?: number; // 0.5–5
  liked?: boolean;
  watchedOn?: string; // ISO date
  title?: string; // judul Letterboxd, buat parameter alasan
}

export interface EngineProfile {
  watches: EngineWatch[];
  source?: 'rss' | 'zip';
}

export type FilmCatalog = ReadonlyMap<number, FilmFeatures>;
