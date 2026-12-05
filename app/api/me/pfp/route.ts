import { NextResponse, type NextRequest } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { PFP_MAX_BYTES, PfpError, processPfp } from '@/lib/profile/pfp';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';

/**
 * POST multipart: file (jpeg/png/webp, maks 5 MB) + kind ("upload" | "headshot" = snapshot karakter dari B).
 * Diolah server (crop 512, WebP, EXIF dibuang), disimpan ke bucket pfp lewat service role.
 * TODO (hari 12–13): rate limit per user.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (Number(request.headers.get('content-length') ?? 0) > PFP_MAX_BYTES + 64 * 1024) return fail('too_large', 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('invalid_body', 400);
  }
  const file = form.get('file');
  const kind = form.get('kind') === 'headshot' ? 'headshot' : 'upload';
  if (!(file instanceof Blob)) return fail('invalid_body', 400);

  try {
    const { data, sha256 } = await processPfp(new Uint8Array(await file.arrayBuffer()));
    const db = createAdminClient();
    const path = `${auth.user.id}/${sha256}.webp`;
    const { error: upError } = await db.storage.from('pfp').upload(path, data, { contentType: 'image/webp', upsert: true, cacheControl: '31536000' });
    if (upError) throw upError;
    const url = `${pfpPrefix()}${path}`;
    const { data: profile, error } = await db.from('profiles').select('loadout').eq('id', auth.user.id).single();
    if (error) throw error;
    const loadout = { ...((profile.loadout as Record<string, unknown>) ?? {}), pfp: { kind, url } };
    const { error: saveError } = await db.from('profiles').update({ loadout: loadout as Json }).eq('id', auth.user.id);
    if (saveError) throw saveError;
    return NextResponse.json({ pfp: { kind, url } });
  } catch (error) {
    if (error instanceof PfpError) return fail(error.code, error.code === 'too_large' ? 413 : 400);
    console.error('pfp failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
