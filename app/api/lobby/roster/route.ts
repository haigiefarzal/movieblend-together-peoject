import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { roster } from '@/lib/lobby/server/lobby.server';

/** GET -> { members: [{ userId, avatar, signatureColor }] } di instance sendiri. Gambar cuma avatar yang ada di sini. */
export const GET = route({ name: 'lobby.roster', auth: 'user', limit: 'lobbyRead' }, async ({ user }) => {
  assertLobby();
  return NextResponse.json({ members: await roster(user.id) });
});
