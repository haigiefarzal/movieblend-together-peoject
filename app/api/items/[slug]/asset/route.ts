import { NextResponse, type NextRequest } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const SIGNED_URL_SECONDS = 300;

/**
 * GET -> URL bertanda tangan (5 menit) buat aset item premium di bucket privat `premium/<slug>/...`.
 * Cuma buat yang punya entitlement aktif.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail('not_found', 404);

  const supabase = await createClient();
  const { data: item } = await supabase.from('items').select('id, premium').eq('slug', slug).maybeSingle();
  if (!item?.premium) return fail('not_found', 404);
  const { data: products } = await supabase.from('products').select('sku').eq('item_id', item.id);
  const skus = (products ?? []).map((p) => p.sku);
  const { data: owned } = skus.length
    ? await supabase.from('entitlements').select('id').in('sku', skus).eq('status', 'active').limit(1)
    : { data: [] };
  if (!owned?.length) return fail('not_found', 404);

  const db = createAdminClient();
  const { data, error } = await db.storage.from('premium').createSignedUrls([`${slug}/frame.webp`, `${slug}/frame-still.webp`], SIGNED_URL_SECONDS);
  if (error || !data) return fail('unavailable', 503);
  const [animated, still] = data.map((d) => d.signedUrl);
  return NextResponse.json({ animated, still, expiresIn: SIGNED_URL_SECONDS }, { headers: { 'Cache-Control': 'private, no-store' } });
}
