import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { createInviteBody } from '@/lib/blend/schemas';
import { createInvite } from '@/lib/blend/service';
import { publicEnv } from '@/lib/env';
import { track } from '@/lib/ops/track.server';

/**
 * POST { relationship, locale? } + header x-turnstile-token -> undangan baru (berlaku 7 hari).
 * Token cuma muncul sekali di sini (yang disimpan cuma hash-nya).
 */
export const POST = route(
  { name: 'blends.create', auth: 'user', limit: 'inviteCreate', turnstile: 'invite', pause: 'invites', body: createInviteBody, maxBytes: 1024 },
  async ({ user, body }) => {
    const invite = await createInvite(supabaseBlendRepo(), user.id, body.relationship);
    track('invite_created', user.id, { relationship: body.relationship });
    const url = new URL(`/${body.locale}/invite/${invite.token}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
    return NextResponse.json({ id: invite.id, url, token: invite.token, expiresAt: invite.expiresAt }, { status: 201 });
  },
);
