import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { sizeBucket } from '@/lib/import/after-import.server';
import { importRssFor } from '@/lib/import/rss-import.server';
import { track } from '@/lib/ops/track.server';
import { ownProfile } from '@/lib/profile/me.server';

export const maxDuration = 60;

/**
 * POST -> impor ulang RSS publik Letterboxd MILIK SENDIRI (username yang udah diverifikasi, cache 6 jam).
 * Username nggak diterima dari client lagi: sebelumnya siapa aja bisa ngimpor RSS orang lain.
 * Belum verifikasi -> 403 needs_verification (lihat /api/me/letterboxd/claim).
 */
export const POST = route({ name: 'import.rss', auth: 'user', limit: 'importRss' }, async ({ user }) => {
  const me = await ownProfile(user.id);
  if (!me?.verified || !me.username) throw new HttpError('needs_verification', 403);
  const result = await importRssFor(user.id, me.username);
  track('import_done', user.id, { source: 'rss', batch: sizeBucket(result.entries) });
  return NextResponse.json(result);
});
