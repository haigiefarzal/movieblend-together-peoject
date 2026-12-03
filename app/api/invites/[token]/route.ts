import { NextResponse, type NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { blendErrorResponse } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { inviteToken } from '@/lib/blend/schemas';
import { inviteInfo } from '@/lib/blend/service';

/**
 * GET -> info undangan buat halaman undangan (boleh tanpa login): status + username pengundang.
 * Sengaja NGGAK ada data film pengundang (persetujuan dua arah).
 * TODO (hari 12–13): rate limit per IP.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = inviteToken.safeParse((await params).token);
  if (!token.success) return fail('not_found', 404);
  try {
    const info = await inviteInfo(supabaseBlendRepo(), token.data);
    if (!info) return fail('not_found', 404);
    return NextResponse.json({ state: info.state, expiresAt: info.expiresAt, inviter: { username: info.inviter.username } });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
