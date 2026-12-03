import { mapLimit } from '@/lib/util/pool';
import type { TmdbClient } from './client';
import { detailsToFilmRow } from './details';

export type EnrichedFilmRow = ReturnType<typeof detailsToFilmRow>;

/**
 * Perkaya film yang belum punya data lengkap (sutradara, negara, keyword, studio).
 * I/O dioper dari luar biar bisa dipakai server (Supabase) dan skrip (memori).
 */
export async function enrichMissing(
  ids: readonly number[],
  deps: {
    tmdb: Pick<TmdbClient, 'movieDetails'>;
    missing: (ids: number[]) => Promise<number[]>;
    save: (rows: EnrichedFilmRow[]) => Promise<void>;
    concurrency?: number;
  },
): Promise<{ enriched: number; failed: number[] }> {
  const todo = await deps.missing([...new Set(ids)]);
  const failed: number[] = [];
  const rows = (
    await mapLimit(todo, deps.concurrency ?? 4, async (id) => {
      try {
        return detailsToFilmRow(await deps.tmdb.movieDetails(id));
      } catch {
        failed.push(id);
        return null;
      }
    })
  ).filter((r): r is EnrichedFilmRow => r !== null);
  if (rows.length) await deps.save(rows);
  return { enriched: rows.length, failed };
}
