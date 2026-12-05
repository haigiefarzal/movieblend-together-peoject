import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { createClient } from '@/lib/supabase/server';

/**
 * GET -> entitlement milik user (dari server/RLS). Halaman balik dari checkout nanya ke sini,
 * JANGAN percaya parameter URL (?checkout_id=...) buat nentuin status bayar.
 */
export const GET = route({ name: 'billing.status', auth: 'user', limit: 'userRead' }, async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('entitlements').select('sku, status, granted_at').order('granted_at', { ascending: false });
  if (error) throw error;
  return NextResponse.json({ entitlements: data ?? [] });
});
