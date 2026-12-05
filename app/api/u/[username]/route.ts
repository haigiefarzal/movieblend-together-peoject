import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { publicProfile } from '@/lib/profile/public.server';

const params = z.object({ username: z.string().regex(/^[A-Za-z0-9_]{1,30}$/) });

/**
 * GET -> profil publik (boleh tanpa login): username terverifikasi, loadout, top 4, persona, badge.
 * Riwayat tontonan nggak pernah ikut. Cuma ejaan username yang tersimpan, tanpa query string (cache CDN).
 */
export const GET = route({ name: 'u.get', auth: 'public', limit: 'publicProfile', params }, async ({ request, params: { username } }) => {
  // Respons di-cache CDN per URL. Query apa pun (`?r=acak`) atau ejaan huruf lain = 404, biar cache nggak bisa dilewatin
  // (sama dengan kartu share, docs/security.md #8). Tiap miss = muat sampai 20.000 tontonan pakai service role.
  if (request.nextUrl.searchParams.size > 0) throw new HttpError('not_found', 404);
  const profile = await publicProfile(username, { exactCase: true });
  if (!profile) throw new HttpError('not_found', 404);
  return NextResponse.json(profile, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } });
});
