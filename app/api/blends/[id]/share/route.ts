import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { rlsCanSeeBlend } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendParams, shareBody } from '@/lib/blend/schemas';
import { updateShare } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';

/** POST { public, hideRatings, hideUsernames } -> versi publik yang disetujui anggota (kartu share + preview link). */
export const POST = route(
  { name: 'blends.share', auth: 'user', limit: 'userWrite', params: blendParams, body: shareBody, maxBytes: 512 },
  async ({ user, params, body }) => {
    if (!(await rlsCanSeeBlend(params.id))) throw new HttpError('not_found', 404);
    await updateShare(supabaseBlendRepo(), params.id, user.id, body);
    track('share_settings', user.id, { public: body.public, hideUsernames: body.hideUsernames });
    return NextResponse.json({ share: body });
  },
);
