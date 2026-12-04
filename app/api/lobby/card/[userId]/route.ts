import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { lobbyCard } from '@/lib/lobby/server/card.server';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { userParams } from '@/lib/lobby/server/schemas';

/** GET -> { card: MiniProfileCard, avatar, chat, actions, next }. 404 kalau kartu nggak boleh dibuka (aturan di card.server.ts). */
export const GET = route({ name: 'lobby.card', auth: 'user', limit: 'lobbyRead', params: userParams }, async ({ user, params }) => {
  assertLobby();
  return NextResponse.json(await lobbyCard(user.id, params.userId));
});
