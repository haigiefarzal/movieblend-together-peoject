import { NextResponse, type NextRequest } from 'next/server';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { fetchRss } from '@/lib/import/rss.server';
import { rssRequest } from '@/lib/import/schemas';
import { saveWatches } from '@/lib/import/save.server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * POST { username } -> baca RSS publik Letterboxd (cache 6 jam), simpan tontonan baru.
 * RSS bawa TMDB ID langsung, jadi nggak perlu dicocokkan. Data ZIP yang udah ada nggak ditimpa.
 * TODO (hari 12–13): rate limit per user.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, rssRequest, 1024);
  if (!body.ok) return body.response;

  const feed = await fetchRss(body.data.username);
  if (!feed.ok) {
    const status = feed.error === 'invalid_username' ? 400 : feed.error === 'not_found' ? 404 : 502;
    return fail(feed.error, status);
  }

  try {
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
      auth.user.id,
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
    return NextResponse.json({ ...result, entries: feed.watches.length, skipped: feed.skipped });
  } catch (error) {
    console.error('rss import failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
