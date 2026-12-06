import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { isItemAdmin } from '@/lib/items/admin.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const SIGNED_URL_SECONDS = 300;
const params = z.object({ slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60) });

/**
 * GET -> URL bertanda tangan (5 menit) buat aset item premium di bucket privat `premium/<slug>/...`.
 * Cuma buat yang punya entitlement aktif (dicek lewat sesi user / RLS), atau admin item (`admins`).
 */
export const GET = route({ name: 'items.asset', auth: 'user', limit: 'userRead', params }, async ({ params: { slug }, user }) => {
  const supabase = await createClient();
  const { data: item } = await supabase.from('items').select('id, premium').eq('slug', slug).maybeSingle();
  if (!item?.premium) throw new HttpError('not_found', 404);
  const { data: products } = await supabase.from('products').select('sku').eq('item_id', item.id);
  const skus = (products ?? []).map((p) => p.sku);
  const { data: owned } = skus.length
    ? await supabase.from('entitlements').select('id').in('sku', skus).eq('status', 'active').limit(1)
    : { data: [] };
  if (!owned?.length && !(await isItemAdmin(user.id))) throw new HttpError('not_found', 404);

  const { data, error } = await createAdminClient()
    .storage.from('premium')
    .createSignedUrls([`${slug}/frame.webp`, `${slug}/frame-still.webp`], SIGNED_URL_SECONDS);
  if (error || !data) throw error ?? new Error('signed url kosong');
  const [animated, still] = data.map((d) => d.signedUrl);
  return NextResponse.json({ animated, still, expiresIn: SIGNED_URL_SECONDS });
});
