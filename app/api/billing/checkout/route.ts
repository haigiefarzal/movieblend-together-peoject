import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { billingConfig } from '@/lib/billing/config.server';
import { createCheckout } from '@/lib/billing/polar';
import { publicEnv } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { routing } from '@/i18n/routing';

/** Client cuma kirim productId (SKU). Produk Polar, harga, dan user ditentuin server. */
const body = z.object({ productId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60), locale: z.enum(routing.locales).default('en') }).strict();

export async function POST(request: NextRequest) {
  const config = billingConfig();
  if (!config) return fail('billing_disabled', 404);
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request, body, 512);
  if (!parsed.ok) return parsed.response;

  try {
    const db = createAdminClient();
    const { data: product, error } = await db
      .from('products')
      .select('sku, polar_product_id, item_id')
      .eq('sku', parsed.data.productId)
      .eq('active', true)
      .maybeSingle();
    if (error) throw error;
    if (!product?.polar_product_id) return fail('not_found', 404);
    const { data: owned } = await db.from('entitlements').select('id').eq('user_id', auth.user.id).eq('sku', product.sku).eq('status', 'active').limit(1);
    if (owned?.length) return fail('already_owned', 409);

    const successUrl = new URL(`/${parsed.data.locale}/wardrobe?checkout_id={CHECKOUT_ID}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
    const checkout = await createCheckout(config, {
      polarProductId: product.polar_product_id,
      userId: auth.user.id,
      sku: product.sku,
      successUrl,
      email: auth.user.email ?? undefined,
    });
    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    console.error('checkout failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
