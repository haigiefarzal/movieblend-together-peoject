import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby, NEXT_INVITE } from '@/lib/lobby/server/flag.server';
import { lobbyState } from '@/lib/lobby/server/lobby.server';

/**
 * GET -> { eligibility: 'ok' | 'age_required' | 'lobby_closed' | 'needs_verification', isAdult, rooms, session, mutedUntil, next }.
 * Semua /api/lobby/* 404 lobby_disabled selama LOBBY_ENABLED bukan 'true'.
 */
export const GET = route({ name: 'lobby.state', auth: 'user', limit: 'lobbyRead' }, async ({ user }) => {
  assertLobby();
  return NextResponse.json({ ...(await lobbyState(user.id)), next: NEXT_INVITE });
});
