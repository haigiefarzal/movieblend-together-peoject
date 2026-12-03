import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';
import { enrichLater, unlockAfterImport } from './after-import.server';
import type { RssParseResult } from './rss';
import { fetchRss } from './rss.server';
import { saveWatches } from './save.server';

const RSS_ERROR_STATUS = { invalid_username: 400, not_found: 404, unavailable: 502, too_large: 502 } as const;

/**
 * Impor RSS publik Letterboxd ke akun user. Pemanggil WAJIB udah mastiin `username` itu milik user
 * (terverifikasi kode MB-XXXX). RSS bawa TMDB ID langsung; data ZIP yang udah ada nggak ditimpa.
 */
export async function importRssFor(userId: string, username: string, options: { fresh?: boolean } = {}) {
  const feed = await fetchRss(username, options);
  if (!feed.ok) throw new HttpError(feed.error, RSS_ERROR_STATUS[feed.error]);
  return importFeed(userId, feed);
}

/** Simpan feed RSS yang udah diambil (dipakai juga setelah verifikasi, biar RSS nggak diambil dua kali). */
export async function importFeed(userId: string, feed: RssParseResult) {
  if (feed.watches.length) {
    // Katalog minimal dari RSS (judul + tahun). Film yang udah ada nggak diubah.
    const { error } = await createAdminClient()
      .from('films')
      .upsert(
        feed.watches.map((w) => ({ tmdb_id: w.film.tmdbId, title: w.film.title, year: w.film.year || null })),
        { onConflict: 'tmdb_id', ignoreDuplicates: true },
      );
    if (error) throw error;
  }
  const result = await saveWatches(
    userId,
    'rss',
    feed.watches.map((w) => ({
      tmdbId: w.film.tmdbId,
      rating: w.rating,
      liked: Boolean(w.liked),
      watchedOn: w.watchedOn,
      letterboxdTitle: w.film.letterboxdTitle,
    })),
    { overwrite: false },
  );
  const unlocked = await unlockAfterImport(userId);
  enrichLater(feed.watches.map((w) => w.film.tmdbId));
  return { ...result, entries: feed.watches.length, skipped: feed.skipped, unlocked };
}
