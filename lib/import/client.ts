import { chunk } from '@/lib/util/pool';
import { MATCH_BATCH, WATCHES_BATCH, type WatchInput } from './schemas';
import type { ImportedFilm } from './types';
import { parseZip } from './zip';

/**
 * Alur import ZIP di browser, siap dipanggil UI (Orang B):
 *   const summary = await importZip(file, { onProgress })
 * 1. Parse ZIP di browser (file mentah nggak pernah keluar dari HP/laptop pengguna).
 * 2. Kirim judul + tahun aja ke /api/import/match buat dapet TMDB ID.
 * 3. Kirim tmdbId + rating + tanggal + like ke /api/import/watches.
 */

export type ImportStage = 'parsing' | 'matching' | 'saving' | 'done';

export interface ImportSummary {
  films: number; // semua entri di export (termasuk serial TV)
  matched: number;
  saved: number;
  /** Entri yang ternyata serial TV (anime, drama). Belum dihitung di Blend v1; tampilkan terpisah. */
  tv: { name: string; year: number | null }[];
  /** Film yang nggak yakin cocok ke TMDB: tampilkan sebagai daftar "perlu dicek". */
  needsReview: { name: string; year: number | null }[];
  matchRate: number; // 0..1, dari film saja (serial TV nggak dihitung)
  /** Slug item selera yang baru kebuka gara-gara import ini (gabungan semua batch). */
  unlocked: string[];
}

export class ImportRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(`${status} ${code}`);
    this.name = 'ImportRequestError';
  }
}

type MatchResponse = { results: { name: string; year: number | null; status: 'matched' | 'tv' | 'needs_review'; tmdbId: number | null }[] };
type SaveResponse = { saved: number; unknownFilms: number[]; unlocked?: string[] };

type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Kena rate limit / server sibuk: tunggu sesuai Retry-After (maks 60 dtk), coba lagi maks 2x. */
const MAX_RETRIES = 2;

async function post<T>(fetchImpl: typeof fetch, url: string, body: unknown, sleep: Sleep = realSleep): Promise<T> {
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
    });
    if ((res.status !== 429 && res.status !== 503) || attempt >= MAX_RETRIES) break;
    const wait = Number(res.headers.get('retry-after'));
    await sleep(Math.min(Number.isFinite(wait) && wait > 0 ? wait : 5, 60) * 1000);
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ImportRequestError(res.status, data.error ?? 'request_failed');
  }
  return (await res.json()) as T;
}

export function toWatchInput(film: ImportedFilm, tmdbId: number): WatchInput {
  return {
    tmdbId,
    rating: film.rating,
    liked: film.liked,
    watchedOn: film.watchedOn,
    watchCount: film.watchCount,
    letterboxdTitle: film.name,
  };
}

export async function importZip(
  file: Blob | ArrayBuffer | Uint8Array,
  options: { fetchImpl?: typeof fetch; onProgress?: (stage: ImportStage, done: number, total: number) => void; sleep?: Sleep } = {},
): Promise<ImportSummary> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const progress = options.onProgress ?? (() => {});

  progress('parsing', 0, 1);
  const { films } = await parseZip(file);
  progress('parsing', 1, 1);

  const watches: WatchInput[] = [];
  const tv: ImportSummary['tv'] = [];
  const needsReview: ImportSummary['needsReview'] = [];
  const batches = chunk(films, MATCH_BATCH);
  for (const [i, batch] of batches.entries()) {
    progress('matching', i, batches.length);
    const { results } = await post<MatchResponse>(fetchImpl, '/api/import/match', {
      films: batch.map(({ name, year }) => ({ name, year })),
    }, options.sleep);
    batch.forEach((film, j) => {
      const r = results[j];
      if (r?.status === 'matched' && r.tmdbId) watches.push(toWatchInput(film, r.tmdbId));
      else if (r?.status === 'tv') tv.push({ name: film.name, year: film.year });
      else needsReview.push({ name: film.name, year: film.year });
    });
  }
  progress('matching', batches.length, batches.length);

  // Dua judul Letterboxd bisa jatuh ke TMDB ID yang sama: gabungin (rating & tanggal terbaru menang).
  const byId = new Map<number, WatchInput>();
  for (const w of watches) {
    const prev = byId.get(w.tmdbId);
    byId.set(
      w.tmdbId,
      prev
        ? {
            ...prev,
            rating: w.rating ?? prev.rating,
            liked: Boolean(prev.liked || w.liked),
            watchedOn: [prev.watchedOn, w.watchedOn].filter(Boolean).sort().at(-1),
            watchCount: (prev.watchCount ?? 1) + (w.watchCount ?? 1),
          }
        : w,
    );
  }

  let saved = 0;
  const unlocked = new Set<string>();
  const saveBatches = chunk([...byId.values()], WATCHES_BATCH);
  for (const [i, batch] of saveBatches.entries()) {
    progress('saving', i, saveBatches.length);
    const res = await post<SaveResponse>(fetchImpl, '/api/import/watches', { source: 'zip', watches: batch }, options.sleep);
    saved += res.saved;
    for (const slug of res.unlocked ?? []) unlocked.add(slug);
  }
  progress('done', 1, 1);

  const matched = films.length - needsReview.length - tv.length;
  const movies = films.length - tv.length;
  return { films: films.length, matched, saved, tv, needsReview, matchRate: movies ? matched / movies : 0, unlocked: [...unlocked] };
}
