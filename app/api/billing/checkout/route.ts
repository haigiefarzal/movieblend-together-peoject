import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { purchaseAgeError } from '@/lib/billing/age';
import { billingConfig } from '@/lib/billing/config.server';
import { createCheckout } from '@/lib/billing/polar';
import { publicEnv } from '@/lib/env';
import { track } from '@/lib/ops/track.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { routing } from '@/i18n/routing';

/**
 * Client cuma kirim productId (SKU). Produk Polar, harga, dan user ditentuin server.
 * 403 `age_required` (tahun lahir belum dikonfirmasi) / `adults_only` (di bawah 18): beli cuma 18+.
 */
const body = z.object({ productId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60), locale: z.enum(routing.locales).default('en') }).strict();

export const POST = route({ name: 'billing.checkout', auth: 'user', limit: 'checkout', body, maxBytes: 512 }, async ({ user, body: input }) => {
  const config = billingConfig();
  if (!config) throw new HttpError('billing_disabled', 404);
  const db = createAdminClient();
  // Beli cuma 18+ (lib/billing/age.ts). Dicek sebelum checkout Polar dibikin.
  const { data: buyer, error: buyerError } = await db.from('profiles').select('is_adult, age_confirmed_at').eq('id', user.id).maybeSingle();
  if (buyerError) throw buyerError;
  const ageError = purchaseAgeError(buyer);
  if (ageError) throw new HttpError(ageError, 403);
  const { data: product, error } = await db
    .from('products')
    .select('sku, polar_product_id, item_id, coins')
    .eq('sku', input.productId)
    .eq('active', true)
    .maybeSingle();
  if (error) throw error;
  if (!product?.polar_product_id) throw new HttpError('not_found', 404);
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
