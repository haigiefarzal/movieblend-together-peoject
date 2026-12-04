import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { blockedList } from '@/lib/lobby/server/social.server';

/** GET -> { blocked: [{ userId, username, pfp, blockedAt }] }. */
export const GET = route({ name: 'lobby.blocks', auth: 'user', limit: 'lobbyRead' }, async ({ user }) => {
  assertLobby();
  return NextResponse.json({ blocked: await blockedList(user.id) });
});
