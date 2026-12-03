import { NextResponse, type NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { hasBearer } from '@/lib/ops/bearer';
import { logError } from '@/lib/ops/log.server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * GET ?minutes=15 (Authorization: Bearer OPS_SECRET) -> error per sumber, rate limit yang kepicu, event produk.
 * Dipanggil .github/workflows/monitor.yml. Sengaja di luar route(): yang dicek secret, bukan sesi.
 */
export async function GET(request: NextRequest) {
  if (!hasBearer(request.headers, process.env.OPS_SECRET)) return fail('not_found', 404);
  const minutes = Math.min(10080, Math.max(1, Number(request.nextUrl.searchParams.get('minutes')) || 15));
  const { data, error } = await createAdminClient().rpc('ops_summary', { p_minutes: minutes });
  if (error) {
    logError('ops.summary', error);
    return fail('unavailable', 503);
  }
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
