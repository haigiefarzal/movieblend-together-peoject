import { NextResponse, type NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { publicProfile } from '@/lib/profile/public.server';

/**
 * GET -> profil publik (boleh tanpa login): username, loadout, top 4, persona, badge.
 * Riwayat tontonan nggak pernah ikut. TODO (hari 12–13): rate limit per IP.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  try {
    const profile = await publicProfile((await params).username);
    if (!profile) return fail('not_found', 404);
    return NextResponse.json(profile, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } });
  } catch (error) {
    console.error('public profile failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
