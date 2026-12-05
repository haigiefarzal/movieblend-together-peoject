import { NextResponse } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { createClient } from '@/lib/supabase/server';

/**
 * GET -> entitlement milik user (dari server/RLS). Halaman balik dari checkout nanya ke sini,
 * JANGAN percaya parameter URL (?checkout_id=...) buat nentuin status bayar.
 */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const supabase = await createClient();
  const { data, error } = await supabase.from('entitlements').select('sku, status, granted_at').order('granted_at', { ascending: false });
  if (error) return fail('unavailable', 503);
  return NextResponse.json({ entitlements: data ?? [] }, { headers: { 'Cache-Control': 'private, no-store' } });
}
