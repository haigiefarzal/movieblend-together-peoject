import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { enrichLater, sizeBucket, unlockAfterImport } from '@/lib/import/after-import.server';
import { saveWatches } from '@/lib/import/save.server';
import { watchesRequest } from '@/lib/import/schemas';
import { track } from '@/lib/ops/track.server';

export const maxDuration = 60;

/**
 * POST { source, watches: [{ tmdbId, rating?, liked, watchedOn?, watchCount, letterboxdTitle? }] } (maks 1000)
 * Upsert ke tabel watches milik user yang login. ZIP menimpa data lama (lebih lengkap).
 * Data film dilengkapi dari TMDB setelah respons (enrichLater), cuma buat film yang tersimpan.
 */
export const POST = route(
  { name: 'import.watches', auth: 'user', limit: 'importWatches', body: watchesRequest, maxBytes: 256 * 1024 },
  async ({ user, body }) => {
    const result = await saveWatches(user.id, body.source, body.watches, { overwrite: body.source === 'zip' });
    const unlocked = await unlockAfterImport(user.id);
    // Cuma film yang ada di katalog (hasil /api/import/match). ID lain dibuang saveWatches; jangan dikirim ke TMDB,
    // biar body berisi ID acak nggak bisa dipakai nyuruh server ngambil ribuan detail film (kuota TMDB + Vercel).
    const unknown = new Set(result.unknownFilms);
    enrichLater(body.watches.map((w) => w.tmdbId).filter((id) => !unknown.has(id)));
    track('import_done', user.id, { source: body.source, batch: sizeBucket(body.watches.length) });
    return NextResponse.json({ ...result, unlocked });
  },
);
