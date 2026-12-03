import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { claimBody } from '@/lib/verify/schemas';
import { track } from '@/lib/ops/track.server';
import { claimUsername } from '@/lib/verify/letterboxd';
import { supabaseVerifyDeps } from '@/lib/verify/letterboxd.server';

/**
 * POST { username } -> kode MB-XXXX (2 jam). Langkah berikutnya di Letterboxd: bikin list (boleh kosong, publik)
 * berjudul persis kode itu, lalu POST /api/me/letterboxd/verify.
 */
export const POST = route(
  { name: 'letterboxd.claim', auth: 'user', limit: 'usernameClaim', body: claimBody, maxBytes: 256 },
  async ({ user, body }) => {
    const claim = await claimUsername(supabaseVerifyDeps(), user.id, body.username);
    track('letterboxd_claimed', user.id);
    return NextResponse.json({ username: claim.username, code: claim.code, expiresAt: claim.expiresAt }, { status: 201 });
  },
);
