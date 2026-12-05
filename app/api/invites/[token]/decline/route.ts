import { NextResponse, type NextRequest } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { blendErrorResponse } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { inviteToken } from '@/lib/blend/schemas';
import { declineInvite } from '@/lib/blend/service';

export async function POST(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const token = inviteToken.safeParse((await params).token);
  if (!token.success) return fail('not_found', 404);
  try {
    await declineInvite(supabaseBlendRepo(), token.data, auth.user.id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
