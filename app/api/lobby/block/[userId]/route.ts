import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { userParams } from '@/lib/lobby/server/schemas';
import { block, unblock } from '@/lib/lobby/server/social.server';

/** POST -> { rejoin }. rejoin = true: sesi lu dihapus (satu instance sama dia), panggil /api/lobby/join lagi. Semua umur. */
export const POST = route({ name: 'lobby.block', auth: 'user', limit: 'block', params: userParams, maxBytes: 64 }, async ({ user, params }) => {
  assertLobby();
  return NextResponse.json(await block(user.id, params.userId));
});

/** DELETE -> 204 (buka blokir). */
export const DELETE = route({ name: 'lobby.unblock', auth: 'user', limit: 'block', params: userParams, maxBytes: 64 }, async ({ user, params }) => {
  assertLobby();
  await unblock(user.id, params.userId);
  return new NextResponse(null, { status: 204 });
});
