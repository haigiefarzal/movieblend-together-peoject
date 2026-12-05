import { NextResponse, type NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { hasBearer } from '@/lib/ops/bearer';
import { logError } from '@/lib/ops/log.server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Cron harian Vercel (vercel.json): hapus data kedaluwarsa (rate limit, klaim, undangan basi, log lama).
 * Vercel ngirim `Authorization: Bearer $CRON_SECRET` otomatis. Sengaja di luar route().
 */
export async function GET(request: NextRequest) {
  if (!hasBearer(request.headers, process.env.CRON_SECRET)) {
    // Cron Vercel jalan tapi secret belum diisi = retensi (docs/privacy.md) diam-diam nggak jalan. Harus kelihatan.
    if (!process.env.CRON_SECRET && request.headers.get('user-agent')?.startsWith('vercel-cron')) {
      logError('cron.cleanup', new Error('CRON_SECRET kosong: pembersihan data nggak jalan'));
    }
    return fail('not_found', 404);
  }
  const { data, error } = await createAdminClient().rpc('cleanup_expired');
  if (error) {
    logError('cron.cleanup', error);
    return fail('unavailable', 503);
  }
  return NextResponse.json({ removed: data }, { headers: { 'Cache-Control': 'no-store' } });
}
