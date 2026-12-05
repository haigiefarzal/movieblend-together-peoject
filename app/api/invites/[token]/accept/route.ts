import { NextResponse, type NextRequest } from 'next/server';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { blendErrorResponse } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { acceptBody, inviteToken } from '@/lib/blend/schemas';
import { acceptInvite } from '@/lib/blend/service';
import { maybeGrantDuoSet } from '@/lib/items/duo.server';

/** POST { relationship } -> "Setuju nge-blend": blend dihitung sekarang. Yang diundang wajib udah nyambungin Letterboxd. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const token = inviteToken.safeParse((await params).token);
  if (!token.success) return fail('not_found', 404);
  const body = await readJson(request, acceptBody, 256);
  if (!body.ok) return body.response;
  try {
    const { blendId } = await acceptInvite(supabaseBlendRepo(), supabaseBlendComputer(), token.data, auth.user.id, body.data.relationship);
    // Set Duo (v1.1, di belakang flag): gagal di sini nggak bikin blend gagal.
    await maybeGrantDuoSet(blendId).catch((e: unknown) => console.error('duo set failed', e instanceof Error ? e.message : e));
    return NextResponse.json({ blendId });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
