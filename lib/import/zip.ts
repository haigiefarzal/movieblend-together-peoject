import { strFromU8, unzipSync, type UnzipFileInfo } from 'fflate';
import Papa from 'papaparse';
import { filmKey, parseIsoDate, parseRating, parseYear, type ImportedFilm, type ZipImport } from './types';

/**
 * Parser export ZIP Letterboxd. Jalan di BROWSER (dan di Node buat skrip/test).
 * File mentah nggak pernah dikirim ke server: yang keluar dari sini cuma judul, tahun, rating, like, tanggal.
 *
 * Yang dibaca cuma 4 file di bawah. reviews, profile (ada email), comments, lists, deleted/, orphaned/
 * sengaja nggak dibuka sama sekali.
 */
export const ZIP_FILES = {
  watched: 'watched.csv',
  ratings: 'ratings.csv',
  diary: 'diary.csv',
  likes: 'likes/films.csv',
} as const;

export const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const MAX_CSV_BYTES = 20 * 1024 * 1024; // per file setelah diekstrak (lindungin dari zip bomb)

export class ZipImportError extends Error {
  constructor(public readonly code: 'too_large' | 'not_zip' | 'not_letterboxd' | 'file_too_large') {
    super(code);
    this.name = 'ZipImportError';
  }
}

type Row = Record<string, string | undefined>;

async function toBytes(input: Blob | ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(await input.arrayBuffer());
}

/** Beberapa export dibungkus satu folder; cari prefix tempat watched.csv/diary.csv berada. */
function findPrefix(names: string[]): string | null {
  for (const anchor of [ZIP_FILES.watched, ZIP_FILES.diary, ZIP_FILES.ratings]) {
    if (names.includes(anchor)) return '';
    const nested = names.find((n) => /^[^/]+\/[^/]+\.csv$/.test(n) && n.endsWith(`/${anchor}`));
    if (nested && !/^(deleted|orphaned|likes|lists)\//.test(nested)) return nested.slice(0, -anchor.length);
  }
  return null;
}

function parseCsv(bytes: Uint8Array | undefined): Row[] {
  if (!bytes) return [];
  const text = strFromU8(bytes).replace(/^﻿/, '');
  const result = Papa.parse<Row>(text, { header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim() });
  return result.data;
}

export async function parseZip(input: Blob | ArrayBuffer | Uint8Array): Promise<ZipImport> {
  const bytes = await toBytes(input);
  if (bytes.byteLength > MAX_ZIP_BYTES) throw new ZipImportError('too_large');

  // Baca daftar isi dulu tanpa ekstrak apa pun (filter yang cuma mencatat nama).
  const names: string[] = [];
  try {
    unzipSync(bytes, {
      filter: (f: UnzipFileInfo) => {
        names.push(f.name);
        return false;
      },
    });
  } catch {
    throw new ZipImportError('not_zip');
  }

  const prefix = findPrefix(names);
  if (prefix === null) throw new ZipImportError('not_letterboxd');
  const wanted = new Set(Object.values(ZIP_FILES).map((f) => prefix + f));

  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!wanted.has(f.name)) return false;
      if (f.originalSize > MAX_CSV_BYTES) throw new ZipImportError('file_too_large');
      return true;
    },
  });

  const watched = parseCsv(files[prefix + ZIP_FILES.watched]);
  const ratings = parseCsv(files[prefix + ZIP_FILES.ratings]);
  const diary = parseCsv(files[prefix + ZIP_FILES.diary]);
  const likes = parseCsv(files[prefix + ZIP_FILES.likes]);

  const films = new Map<string, ImportedFilm & { diaryRating?: number; diaryDate?: string }>();
  let skippedRows = 0;

  const upsert = (row: Row): (ImportedFilm & { diaryRating?: number; diaryDate?: string }) | null => {
    const name = row.Name?.trim();
    if (!name || name.length > 300) {
      skippedRows++;
      return null;
    }
    const year = parseYear(row.Year);
    const key = filmKey(name, year);
    let film = films.get(key);
    if (!film) {
      film = { name, year, liked: false, watchCount: 0 };
      films.set(key, film);
    }
    return film;
  };

  for (const row of watched) upsert(row);

  for (const row of diary) {
    const film = upsert(row);
    if (!film) continue;
    film.watchCount++;
    const date = parseIsoDate(row['Watched Date']) ?? parseIsoDate(row.Date);
    const rating = parseRating(row.Rating);
    // Entri diary paling baru yang menentukan tanggal & rating cadangan.
    if (date && (!film.diaryDate || date >= film.diaryDate)) {
      film.diaryDate = date;
      if (rating !== undefined) film.diaryRating = rating;
    } else if (rating !== undefined && film.diaryRating === undefined) {
      film.diaryRating = rating;
    }
  }

  for (const row of ratings) {
    const film = upsert(row);
    const rating = parseRating(row.Rating);
    if (film && rating !== undefined) film.rating = rating;
  }

  for (const row of likes) {
    const film = upsert(row);
    if (film) film.liked = true;
  }

  const result: ImportedFilm[] = [];
  for (const { diaryRating, diaryDate, ...film } of films.values()) {
    result.push({
      ...film,
      rating: film.rating ?? diaryRating,
      watchedOn: diaryDate,
      watchCount: Math.max(1, film.watchCount),
    });
  }

  return {
    films: result,
    stats: {
      watched: watched.length,
      rated: result.filter((f) => f.rating !== undefined).length,
      diaryEntries: diary.length,
      liked: likes.length,
      films: result.length,
      skippedRows,
    },
  };
}
