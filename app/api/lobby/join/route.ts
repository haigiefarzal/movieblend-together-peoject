import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby, NEXT_INVITE } from '@/lib/lobby/server/flag.server';
import { joinRoom } from '@/lib/lobby/server/lobby.server';
import { joinBody } from '@/lib/lobby/server/schemas';
import { track } from '@/lib/ops/track.server';

/**
 * POST { roomId } -> { roomId, instance, topic, sysTopic, inbox, expiresAt, ttlSeconds, heartbeatSeconds, next }.
 * Join channel Realtime private `topic` (presence + posisi), `sysTopic` (emote dari server, cuma baca), `inbox`.
 */
export const POST = route({ name: 'lobby.join', auth: 'user', limit: 'lobbyJoin', body: joinBody, maxBytes: 256 }, async ({ user, body }) => {
  assertLobby();
  const session = await joinRoom(user.id, body.roomId);
  track('lobby_joined', user.id, { room: body.roomId });
  return NextResponse.json({ ...session, next: NEXT_INVITE });
});
