import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { tokenParams } from '@/lib/blend/schemas';
import { inviteInfo } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';
import { inviterCard } from '@/lib/profile/public.server';

/**
 * GET -> info undangan buat halaman undangan (boleh tanpa login): status + username (terverifikasi) + karakter/PFP pengundang.
 * Sengaja NGGAK ada data film pengundang (persetujuan dua arah).
 */
export const GET = route({ name: 'invites.get', auth: 'public', limit: 'inviteView', params: tokenParams }, async ({ params }) => {
  const info = await inviteInfo(supabaseBlendRepo(), params.token);
  if (!info) throw new HttpError('not_found', 404);
  const card = await inviterCard(info.inviter.id);
  track('invite_viewed', null, { state: info.state });
  return NextResponse.json(
    {
      state: info.state,
      expiresAt: info.expiresAt,
      inviter: { username: info.inviter.username, verified: info.inviter.verified, loadout: card?.loadout ?? null },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
});
