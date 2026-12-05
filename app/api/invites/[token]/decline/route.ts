import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { tokenParams } from '@/lib/blend/schemas';
import { declineInvite } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';

export const POST = route({ name: 'invites.decline', auth: 'user', limit: 'inviteRespond', params: tokenParams }, async ({ user, params }) => {
  await declineInvite(supabaseBlendRepo(), params.token, user.id);
  track('invite_declined', user.id);
  return new NextResponse(null, { status: 204 });
});
