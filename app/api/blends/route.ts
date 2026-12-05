import { NextResponse, type NextRequest } from 'next/server';
import { readJson, requireUser } from '@/lib/api/http';
import { blendErrorResponse } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { createInviteBody } from '@/lib/blend/schemas';
import { createInvite } from '@/lib/blend/service';
import { publicEnv } from '@/lib/env';

/** POST { relationship, locale? } -> undangan baru (berlaku 7 hari). Token cuma muncul sekali di sini. */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, createInviteBody, 1024);
  if (!body.ok) return body.response;
  try {
    const invite = await createInvite(supabaseBlendRepo(), auth.user.id, body.data.relationship);
    const url = new URL(`/${body.data.locale}/invite/${invite.token}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
    return NextResponse.json({ id: invite.id, url, token: invite.token, expiresAt: invite.expiresAt }, { status: 201 });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
