import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { sendEmote } from '@/lib/lobby/server/lobby.server';
import { emoteBody } from '@/lib/lobby/server/schemas';

/** POST { emote: 'wave' | 'high-five' | 'popcorn' | 'sit' } -> 204. Server broadcast event `emote` { userId, emote, at } ke sysTopic. */
export const POST = route({ name: 'lobby.emote', auth: 'user', limit: 'lobbyEmote', body: emoteBody, maxBytes: 128 }, async ({ user, body }) => {
  assertLobby();
  await sendEmote(user.id, body.emote);
  return new NextResponse(null, { status: 204 });
});
