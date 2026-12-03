import { NextResponse, type NextRequest } from 'next/server';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { blendErrorResponse, rlsCanSeeBlend } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId, shareBody } from '@/lib/blend/schemas';
import { updateShare } from '@/lib/blend/service';

/** POST { public, hideRatings, hideUsernames } -> versi publik yang disetujui anggota (kartu share + preview link). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const id = blendId.safeParse((await params).id);
  if (!id.success || !(await rlsCanSeeBlend(id.data))) return fail('not_found', 404);
  const body = await readJson(request, shareBody, 512);
  if (!body.ok) return body.response;
  try {
    await updateShare(supabaseBlendRepo(), id.data, auth.user.id, body.data);
    return NextResponse.json({ share: body.data });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
