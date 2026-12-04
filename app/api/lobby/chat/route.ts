import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { listChats } from '@/lib/lobby/server/chat.server';
import { assertLobby } from '@/lib/lobby/server/flag.server';

/** GET -> { incoming, outgoing, active }: ChatRequest + { with: { userId, username, pfp }, lastMessageAt }. */
export const GET = route({ name: 'lobby.chats', auth: 'user', limit: 'lobbyRead' }, async ({ user }) => {
  assertLobby();
  return NextResponse.json(await listChats(user.id));
});
