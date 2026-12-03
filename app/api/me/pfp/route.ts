import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { readBody } from '@/lib/api/http';
import { route } from '@/lib/api/route';
import { logError } from '@/lib/ops/log.server';
import { track } from '@/lib/ops/track.server';
import { PFP_MAX_BYTES, processPfp } from '@/lib/profile/pfp';
import { pfpPrefix } from '@/lib/profile/public.server';
import { removeFolder } from '@/lib/profile/storage.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';

/**
 * POST multipart: file (jpeg/png/webp, maks 5 MB) + kind ("upload" | "headshot" = snapshot karakter dari B).
 * Diolah server (crop 512, WebP, EXIF dibuang), disimpan ke bucket pfp lewat service role.
 * Foto lama dihapus setelah yang baru kepasang (bucket-nya publik).
 */
export const POST = route({ name: 'me.pfp', auth: 'user', limit: 'pfp' }, async ({ request, user }) => {
  // Batas byte dibaca dari stream dulu, baru di-parse jadi form (jangan percaya content-length doang).
  const raw = await readBody(request, PFP_MAX_BYTES + 64 * 1024);
  if (!raw.ok) throw new HttpError('too_large', 413);
  let form: FormData;
  try {
    form = await new Response(raw.bytes, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData();
  } catch {
    throw new HttpError('invalid_body', 400);
  }
  const file = form.get('file');
  const kind = form.get('kind') === 'headshot' ? 'headshot' : 'upload';
  if (!(file instanceof Blob)) throw new HttpError('invalid_body', 400);

  const { data, sha256 } = await processPfp(new Uint8Array(await file.arrayBuffer()));
  const db = createAdminClient();
  const name = `${sha256}.webp`;
  const path = `${user.id}/${name}`;
  const { error: upError } = await db.storage.from('pfp').upload(path, data, { contentType: 'image/webp', upsert: true, cacheControl: '31536000' });
  if (upError) throw upError;
  const url = `${pfpPrefix()}${path}`;
  const { data: profile, error } = await db.from('profiles').select('loadout').eq('id', user.id).single();
  if (error) throw error;
  const loadout = { ...((profile.loadout as Record<string, unknown>) ?? {}), pfp: { kind, url } };
  const { error: saveError } = await db.from('profiles').update({ loadout: loadout as Json }).eq('id', user.id);
  if (saveError) throw saveError;
  await removeFolder(db, 'pfp', user.id, [name]).catch((e: unknown) => logError('me.pfp.cleanup', e));
  track('pfp_uploaded', user.id, { kind });
  return NextResponse.json({ pfp: { kind, url } });
});
