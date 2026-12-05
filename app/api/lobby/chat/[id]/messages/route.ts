import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { messages, sendMessage } from '@/lib/lobby/server/chat.server';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { beforeQuery, idParams, messageBody } from '@/lib/lobby/server/schemas';

/** GET ?before=<id> -> { messages: [{ id, from: 'me' | 'them', body, flagged, createdAt }], hasMore }. */
export const GET = route({ name: 'lobby.messages', auth: 'user', limit: 'lobbyRead', params: idParams }, async ({ user, params, request }) => {
  assertLobby();
  const before = beforeQuery.safeParse(request.nextUrl.searchParams.get('before') ?? undefined);
  if (!before.success) throw new HttpError('invalid_body', 400);
  return NextResponse.json(await messages(user.id, params.id, before.data));
});

/** POST { body } (maks 500 karakter) -> { message }. Kata kasar & link disamarkan sebelum disimpan. */
export const POST = route(
  { name: 'lobby.send', auth: 'user', limit: ['chatSend', 'chatSendDaily'], params: idParams, body: messageBody, maxBytes: 4096 },
  async ({ user, params, body }) => {
    assertLobby();
    return NextResponse.json(await sendMessage(user.id, params.id, body.body), { status: 201 });
  },
);
