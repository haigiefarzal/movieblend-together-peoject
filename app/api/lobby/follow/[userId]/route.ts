import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { userParams } from '@/lib/lobby/server/schemas';
import { follow, unfollow } from '@/lib/lobby/server/social.server';

/** POST -> { follow: 'following' | 'mutual' }. Dua-duanya 18+ (403 adults_only). */
export const POST = route({ name: 'lobby.follow', auth: 'user', limit: 'follow', params: userParams, maxBytes: 64 }, async ({ user, params }) => {
  assertLobby();
  return NextResponse.json(await follow(user.id, params.userId));
});

/** DELETE -> { follow: 'none' }. */
export const DELETE = route({ name: 'lobby.unfollow', auth: 'user', limit: 'follow', params: userParams, maxBytes: 64 }, async ({ user, params }) => {
  assertLobby();
  return NextResponse.json(await unfollow(user.id, params.userId));
});
