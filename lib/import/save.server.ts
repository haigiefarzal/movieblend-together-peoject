import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { createClient } from '@/lib/supabase/server';
import { chunk } from '@/lib/util/pool';
import type { WatchInput } from './schemas';

/**
 * Simpan tontonan atas nama user yang login, pakai sesi user (BUKAN service role): RLS yang jaga
 * supaya user cuma bisa nulis baris miliknya sendiri.
 * Film yang belum ada di katalog `films` dilewati dan dilaporkan (harus lewat /api/import/match dulu).
 */
export async function saveWatches(
  userId: string,
  source: 'zip' | 'rss',
  watches: readonly (Required<Pick<WatchInput, 'tmdbId'>> & Omit<WatchInput, 'tmdbId'>)[],
  options: { overwrite: boolean },
) {
  const supabase = await createClient();
  const ids = [...new Set(watches.map((w) => w.tmdbId))];
  // Dipotong per 300 ID: 1000 ID di satu filter `in` = URL ~10 KB, bisa ditolak gateway.
  const knownIds = new Set<number>();
  for (const part of chunk(ids, 300)) {
    const { data: known, error: filmsError } = await supabase.from('films').select('tmdb_id').in('tmdb_id', part);
    if (filmsError) throw filmsError;
    for (const f of known ?? []) knownIds.add(f.tmdb_id);
  }

  const rows = watches
    .filter((w) => knownIds.has(w.tmdbId))
    .map((w) => ({
      user_id: userId,
      tmdb_id: w.tmdbId,
      rating: w.rating ?? null,
      liked: w.liked ?? false,
      watched_on: w.watchedOn ?? null,
      watch_count: w.watchCount ?? 1,
      letterboxd_title: w.letterboxdTitle ?? null,
      source,
    }));

  if (rows.length) {
    const { error } = await supabase
      .from('watches')
      .upsert(rows, { onConflict: 'user_id,tmdb_id', ignoreDuplicates: !options.overwrite });
    // Trigger watches_cap (maks 20.000 tontonan per user): jawaban terencana, bukan 503.
    if (error?.code === '23514' && /too_many_watches/.test(error.message)) throw new HttpError('too_many_watches', 409);
    if (error) throw error;
  }

  return { saved: rows.length, unknownFilms: ids.filter((id) => !knownIds.has(id)) };
}
