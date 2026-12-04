import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { lobbyInviteBody, userParams } from '@/lib/lobby/server/schemas';
import { inviteFromLobby } from '@/lib/lobby/server/social.server';

/**
 * Ajak Blend dari Lobi. POST { relationship, locale? } + header x-turnstile-token -> { id, url, token, expiresAt, delivered }.
 * Target dapat event `blend_invite` di kotak masuknya. Syarat: satu instance + kartunya kebuka. Semua umur.
 */
export const POST = route(
  {
    name: 'lobby.invite',
    auth: 'user',
    limit: 'inviteCreate',
    turnstile: 'invite',
    pause: 'invites',
    params: userParams,
    body: lobbyInviteBody,
    maxBytes: 1024,
  },
  async ({ user, params, body }) => {
    assertLobby();
    return NextResponse.json(await inviteFromLobby(user.id, params.userId, body.relationship, body.locale), { status: 201 });
  },
);
