/** Satu film hasil import ZIP, sebelum dicocokkan ke TMDB (CSV Letterboxd nggak bawa TMDB ID). */
export interface ImportedFilm {
  name: string; // judul persis dari Letterboxd
  year: number | null;
  rating?: number; // 0.5–5, rating terkini
  liked: boolean;
  watchedOn?: string; // ISO date, tontonan terakhir dari diary
  watchCount: number; // jumlah entri diary (minimal 1)
}

export interface ZipImport {
  films: ImportedFilm[];
  stats: { watched: number; rated: number; diaryEntries: number; liked: number; films: number; skippedRows: number };
}

/** Kunci gabung per film: judul + tahun (URI di diary itu per entri, bukan per film). */
export function filmKey(name: string, year: number | null): string {
  return `${name.trim()}\u0000${year ?? ''}`;
}

/** Rating Letterboxd valid: 0.5–5 kelipatan 0.5. */
export function parseRating(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
  if (!Number.isFinite(n) || n < 0.5 || n > 5 || n * 2 !== Math.round(n * 2)) return undefined;
  return n;
}

export function parseYear(value: unknown): number | null {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isInteger(n) && n >= 1870 && n <= 2100 ? n : null;
}

/** Tanggal ISO YYYY-MM-DD yang valid, atau undefined. */
export function parseIsoDate(value: unknown): string | undefined {
  const s = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? undefined : s;
}
