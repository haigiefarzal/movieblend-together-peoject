import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { respondChat } from '@/lib/lobby/server/chat.server';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { idParams, respondBody } from '@/lib/lobby/server/schemas';

/** POST { accept } -> { status: 'accepted' | 'declined' }. Cuma penerima, cuma yang masih pending. */
export const POST = route(
  { name: 'lobby.chatRespond', auth: 'user', limit: 'userWrite', params: idParams, body: respondBody, maxBytes: 128 },
  async ({ user, params, body }) => {
    assertLobby();
    return NextResponse.json(await respondChat(user.id, params.id, body.accept));
  },
);
