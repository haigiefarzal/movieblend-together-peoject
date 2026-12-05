import { mapLimit } from '@/lib/util/pool';
import type { TmdbClient } from './client';
import { detailsToFilmRow } from './details';

export type EnrichedFilmRow = ReturnType<typeof detailsToFilmRow>;

/**
 * Perkaya film yang belum punya data lengkap (sutradara, negara, keyword, studio).
 * I/O dioper dari luar biar bisa dipakai server (Supabase) dan skrip (memori).
 * Film yang ditandai `adult` di TMDB dilewati (masuk `failed`), jadi nggak pernah ditulis ke katalog.
 *
 * Disimpan per `batchSize` baris (default 50) begitu kekumpul, bukan sekali di akhir: kalau fungsi Vercel kepotong
 * `maxDuration` (import ZIP 1000 film = ratusan request TMDB), yang udah keambil tetap kesimpan, dan panggilan berikutnya
 * cuma ngambil sisanya. `deadline` (epoch ms): lewat batas itu, film sisanya nggak diambil (`skipped`), yang udah ada
 * tetap disimpan. Dipakai di "Setuju" biar skor nggak nunggu TMDB sampai timeout.
 */
export async function enrichMissing(
  ids: readonly number[],
  deps: {
    tmdb: Pick<TmdbClient, 'movieDetails'>;
    missing: (ids: number[]) => Promise<number[]>;
    save: (rows: EnrichedFilmRow[]) => Promise<void>;
    concurrency?: number;
    batchSize?: number;
    deadline?: number;
    now?: () => number;
  },
): Promise<{ enriched: number; failed: number[]; skipped: number }> {
  const todo = await deps.missing([...new Set(ids)]);
  const now = deps.now ?? Date.now;
  const batchSize = deps.batchSize ?? 50;
  const failed: number[] = [];
  let pending: EnrichedFilmRow[] = [];
  let enriched = 0;
  let skipped = 0;
  // Simpan satu-satu (berurutan), error simpan tetap dilempar ke yang manggil.
  let saving: Promise<void> = Promise.resolve();
  const flush = () => {
    const rows = pending;
    pending = [];
    if (rows.length) {
      enriched += rows.length;
      saving = saving.then(() => deps.save(rows));
    }
    return saving;
  };

  await mapLimit(todo, deps.concurrency ?? 8, async (id) => {
    if (deps.deadline !== undefined && now() >= deps.deadline) {
      skipped += 1;
      return;
    }
    let details: Awaited<ReturnType<TmdbClient['movieDetails']>>;
    try {
      details = await deps.tmdb.movieDetails(id);
    } catch {
      failed.push(id);
      return;
    }
    // Film dewasa nggak pernah masuk katalog (search & discover juga include_adult=false).
    if (details.adult === true) {
      failed.push(id);
      return;
    }
    pending.push(detailsToFilmRow(details));
    if (pending.length >= batchSize) await flush();
  });
  await flush();
  return { enriched, failed, skipped };
}
