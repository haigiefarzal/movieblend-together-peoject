import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { ageBody } from '@/lib/profile/age';
import { setBirthYear } from '@/lib/profile/age.server';

/**
 * POST { birthYear } -> { isAdult }. Sekali per akun (409 age_already_set). Di bawah 13 -> 403 too_young
 * (tahun lahir nggak disimpan, Lobi tertutup, Blend tetap bisa). Nggak di belakang LOBBY_ENABLED.
 */
export const POST = route({ name: 'me.age', auth: 'user', limit: 'ageConfirm', body: ageBody, maxBytes: 256 }, async ({ user, body }) => {
  const result = await setBirthYear(user.id, body.birthYear);
  track('age_confirmed', user.id, { adult: result.isAdult });
  return NextResponse.json(result);
});
