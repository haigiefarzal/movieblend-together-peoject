import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { heartbeat } from '@/lib/lobby/server/lobby.server';

/** POST -> { expiresAt }. Panggil tiap heartbeatSeconds. 409 session_expired = masuk lagi lewat /api/lobby/join. */
export const POST = route({ name: 'lobby.heartbeat', auth: 'user', limit: 'lobbyHeartbeat', maxBytes: 64 }, async ({ user }) => {
  assertLobby();
  return NextResponse.json(await heartbeat(user.id));
});
