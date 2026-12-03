import { after, NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { acceptBody, tokenParams } from '@/lib/blend/schemas';
import { acceptInvite } from '@/lib/blend/service';
import { maybeGrantDuoSet } from '@/lib/items/duo.server';
import { logError } from '@/lib/ops/log.server';
import { scoreBucket, track } from '@/lib/ops/track.server';

export const maxDuration = 60;

/**
 * POST { relationship } -> "Setuju nge-blend": balik { blendId, score, relationship } (skor buat reveal B3, tier
 * dihitung UI pakai tierLabelKey). 4 rak dihitung setelah respons terkirim; GET blend balik `shelvesPending: true`
 * sampai rak siap. Yang diundang wajib udah nyambungin Letterboxd.
 */
export const POST = route(
  { name: 'invites.accept', auth: 'user', limit: 'inviteRespond', pause: 'invites', params: tokenParams, body: acceptBody, maxBytes: 256 },
  async ({ user, params, body }) => {
    const { blendId, score, relationship } = await acceptInvite(supabaseBlendRepo(), supabaseBlendComputer(), params.token, user.id, body.relationship, {
      schedule: (task) => after(task),
      onShelvesError: (error) => logError('invites.accept.shelves', error),
    });
    track('invite_accepted', user.id, { relationship, score: scoreBucket(score) });
    // Set Duo (v1.1, di belakang flag): gagal di sini nggak bikin blend gagal.
    await maybeGrantDuoSet(blendId).catch((e: unknown) => logError('duo-set', e));
    return NextResponse.json({ blendId, score, relationship });
  },
);
