import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { leave } from '@/lib/lobby/server/lobby.server';

/** POST -> 204. Keluar ruang (sesi dihapus; channel Realtime tetap harus di-unsubscribe di client). */
export const POST = route({ name: 'lobby.leave', auth: 'user', limit: 'userWrite', maxBytes: 64 }, async ({ user }) => {
  assertLobby();
  await leave(user.id);
  return new NextResponse(null, { status: 204 });
});
