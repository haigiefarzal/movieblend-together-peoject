import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { publicProfile } from '@/lib/profile/public.server';

const params = z.object({ username: z.string().regex(/^[A-Za-z0-9_]{1,30}$/) });

/**
 * GET -> profil publik (boleh tanpa login): username terverifikasi, loadout, top 4, persona, badge.
 * Riwayat tontonan nggak pernah ikut.
 */
export const GET = route({ name: 'u.get', auth: 'public', limit: 'publicProfile', params }, async ({ params: { username } }) => {
  const profile = await publicProfile(username);
  if (!profile) throw new HttpError('not_found', 404);
  return NextResponse.json(profile, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } });
});
