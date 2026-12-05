import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { createClient } from '@/lib/supabase/server';

/**
 * GET -> entitlement + saldo koin milik user (dari server/RLS). Halaman balik dari checkout nanya ke sini,
 * JANGAN percaya parameter URL (?checkout_id=...) buat nentuin status bayar.
 */
export const GET = route({ name: 'billing.status', auth: 'user', limit: 'userRead' }, async () => {
  const supabase = await createClient();
  const [{ data, error }, wallet] = await Promise.all([
    supabase.from('entitlements').select('sku, status, granted_at').order('granted_at', { ascending: false }),
    supabase.from('coin_wallets').select('balance').maybeSingle(),
  ]);
  if (error) throw error;
  if (wallet.error) throw wallet.error;
  return NextResponse.json({ entitlements: data ?? [], coins: wallet.data?.balance ?? 0 });
});
