import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { billingConfig } from '@/lib/billing/config.server';
import { createCheckout } from '@/lib/billing/polar';
import { publicEnv } from '@/lib/env';
import { track } from '@/lib/ops/track.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { routing } from '@/i18n/routing';

/** Client cuma kirim productId (SKU). Produk Polar, harga, dan user ditentuin server. */
const body = z.object({ productId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60), locale: z.enum(routing.locales).default('en') }).strict();

export const POST = route({ name: 'billing.checkout', auth: 'user', limit: 'checkout', body, maxBytes: 512 }, async ({ user, body: input }) => {
  const config = billingConfig();
  if (!config) throw new HttpError('billing_disabled', 404);
  const db = createAdminClient();
  const { data: product, error } = await db
    .from('products')
    .select('sku, polar_product_id, item_id, coins')
    .eq('sku', input.productId)
    .eq('active', true)
    .maybeSingle();
  if (error) throw error;
  if (!product?.polar_product_id) throw new HttpError('not_found', 404);
  // Bayar pakai uang (paket koin / item premium) cuma 18+ yang umurnya udah dikonfirmasi server (keputusan owner 5 Des,
  // syarat Polar). `is_adult` cuma ditulis server (`set_birth_year` + cron), client nggak bisa ngubah.
  const { data: me, error: meError } = await db.from('profiles').select('is_adult').eq('id', user.id).maybeSingle();
  if (meError) throw meError;
  if (!me?.is_adult) throw new HttpError('adults_only', 403);
  // Item cuma bisa dibeli sekali; paket koin boleh dibeli berkali-kali.
  if (product.coins === null) {
    const { data: owned } = await db.from('entitlements').select('id').eq('user_id', user.id).eq('sku', product.sku).eq('status', 'active').limit(1);
    if (owned?.length) throw new HttpError('already_owned', 409);
  }

  const successUrl = new URL(`/${input.locale}/wardrobe?checkout_id={CHECKOUT_ID}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
  const checkout = await createCheckout(config, {
    polarProductId: product.polar_product_id,
    userId: user.id,
    sku: product.sku,
    successUrl,
    email: user.email ?? undefined,
  });
  track('checkout_started', user.id, { sku: product.sku });
  return NextResponse.json({ url: checkout.url });
});
