import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { createAdminClient } from '@/lib/supabase/admin';

/** GET -> { ok, db } buat monitor (GitHub Actions tiap 15 menit) dan cek setelah deploy. Tanpa info sensitif. */
export const GET = route({ name: 'health', auth: 'public', limit: 'health' }, async () => {
  const started = Date.now();
  const { error } = await createAdminClient().from('items').select('id', { head: true, count: 'exact' }).limit(1);
  const db = error ? 'down' : 'ok';
  return NextResponse.json(
    { ok: !error, db, dbMs: Date.now() - started, version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local' },
    { status: error ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
});
