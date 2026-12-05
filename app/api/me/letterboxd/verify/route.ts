import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { importFeed } from '@/lib/import/rss-import.server';
import { logError } from '@/lib/ops/log.server';
import { track } from '@/lib/ops/track.server';
import { verifyClaim } from '@/lib/verify/letterboxd';
import { supabaseVerifyDeps } from '@/lib/verify/letterboxd.server';

export const maxDuration = 60;

/**
 * POST -> cek RSS publik (fresh) buat list berjudul kode MB-XXXX. Ketemu: username jadi milik user (verified)
 * dan ±50 tontonan terbaru dari RSS langsung diimpor. Belum ketemu: 409 code_not_found (Letterboxd kadang
 * telat beberapa menit; coba lagi).
 */
export const POST = route({ name: 'letterboxd.verify', auth: 'user', limit: 'usernameVerify' }, async ({ user }) => {
  const { username, feed } = await verifyClaim(supabaseVerifyDeps(), user.id);
  track('letterboxd_verified', user.id);
  // Impor gagal nggak ngebatalin verifikasi (bisa diulang lewat /api/import/rss).
  const imported = await importFeed(user.id, feed).catch((error: unknown) => {
    logError('letterboxd.verify.import', error);
    return null;
  });
  return NextResponse.json({ username, verified: true, imported });
});
