import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { reportBody } from '@/lib/lobby/server/schemas';
import { report } from '@/lib/lobby/server/social.server';

/**
 * POST { userId, context, reason, messageId?, note? } + header x-turnstile-token -> 201 { id }. Semua umur.
 * 3 pelapor berbeda dalam 24 jam = target di-mute otomatis (pelapor nggak dikasih tahu).
 */
export const POST = route(
  { name: 'lobby.report', auth: 'user', limit: 'report', turnstile: 'report', body: reportBody, maxBytes: 2048 },
  async ({ user, body }) => {
    assertLobby();
    return NextResponse.json(await report(user.id, body), { status: 201 });
  },
);
