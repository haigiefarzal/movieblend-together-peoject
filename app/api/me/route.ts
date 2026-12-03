import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { deleteAccount, ownProfile } from '@/lib/profile/me.server';
import { createClient } from '@/lib/supabase/server';

/** GET -> status diri sendiri buat onboarding: username + verifikasi, jumlah film, klaim kode yang lagi jalan, loadout. */
export const GET = route({ name: 'me.get', auth: 'user', limit: 'userRead' }, async ({ user }) => {
  const me = await ownProfile(user.id);
  if (!me) throw new HttpError('not_found', 404);
  return NextResponse.json(me);
});

const deleteBody = z.object({ confirm: z.literal('delete-my-account') }).strict();

/**
 * DELETE { confirm: "delete-my-account" } -> hapus akun + semua data (permanen).
 * Blend bareng orang lain ikut kehapus di dua sisi. Pembelian lewat Polar tetap tercatat di Polar (urusan pajak).
 */
export const DELETE = route(
  { name: 'me.delete', auth: 'user', limit: 'accountDanger', body: deleteBody, maxBytes: 256 },
  async ({ user }) => {
    await deleteAccount(user.id);
    track('account_deleted', null);
    await (await createClient()).auth.signOut().catch(() => undefined);
    return new NextResponse(null, { status: 204 });
  },
);
