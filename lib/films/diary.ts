/**
 * Film Saya: daftar tontonan sendiri (privat, cuma pemiliknya). Fungsi murni buat urutan & halaman; datanya dari
 * `diary.server.ts`.
 */

export const DIARY_SORTS = ['recent', 'rating', 'release', 'title'] as const;
export type DiarySort = (typeof DIARY_SORTS)[number];

/** Poster per halaman (kelipatan 2, 3, 4, 6, 8 kolom biar baris terakhir penuh). */
export const DIARY_PAGE_SIZE = 72;

export interface DiaryFilm {
  tmdbId: number;
  /** Judul Letterboxd kalau ada (judul yang dia log), selain itu judul TMDB en-US (docs/recs.md). */
  title: string;
  year: number | null;
  posterPath: string | null;
  /** 0,5–5 atau null (nggak dirating). */
  rating: number | null;
  liked: boolean;
  /** Tanggal nonton (YYYY-MM-DD) dari diary Letterboxd; null kalau cuma ditandai "watched". */
  watchedOn: string | null;
  watchCount: number;
  /** Kapan baris ini terakhir diimpor (ISO). */
  addedAt: string;
}

export function parseSort(value: unknown): DiarySort {
  return typeof value === 'string' && (DIARY_SORTS as readonly string[]).includes(value) ? (value as DiarySort) : 'recent';
}

export function parsePage(value: unknown): number {
  const n = typeof value === 'string' && /^\d{1,5}$/.test(value) ? Number(value) : 1;
  return n >= 1 ? n : 1;
}

const desc = <T extends string | number>(a: T | null, b: T | null): number => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? 1 : -1);

/** Urutan stabil (salinan baru). Yang nggak punya nilai (tanggal/rating/tahun kosong) selalu di belakang. */
export function sortDiary(films: readonly DiaryFilm[], sort: DiarySort, locale = 'en'): DiaryFilm[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const byTitle = (a: DiaryFilm, b: DiaryFilm) => collator.compare(a.title, b.title) || a.tmdbId - b.tmdbId;
  const byRecent = (a: DiaryFilm, b: DiaryFilm) => desc(a.watchedOn, b.watchedOn) || desc(a.addedAt, b.addedAt) || byTitle(a, b);
  const compare: Record<DiarySort, (a: DiaryFilm, b: DiaryFilm) => number> = {
    recent: byRecent,
    rating: (a, b) => desc(a.rating, b.rating) || byRecent(a, b),
    release: (a, b) => desc(a.year, b.year) || byTitle(a, b),
    title: byTitle,
  };
  return [...films].sort(compare[sort]);
}

/** Potong satu halaman. Halaman di luar jangkauan dijepit ke halaman terakhir (atau 1 kalau kosong). */
export function paginate<T>(items: readonly T[], page: number, size = DIARY_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, Math.floor(page)), pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages, total: items.length };
}

/** Ringkasan kecil buat kepala halaman: jumlah, yang dirating, rata-rata rating (null kalau belum ada), yang disukai. */
export function diaryStats(films: readonly DiaryFilm[]) {
  const rated = films.filter((f) => f.rating !== null);
  const sum = rated.reduce((s, f) => s + (f.rating ?? 0), 0);
  return {
    total: films.length,
    rated: rated.length,
    average: rated.length ? Math.round((sum / rated.length) * 10) / 10 : null,
    liked: films.filter((f) => f.liked).length,
  };
}
