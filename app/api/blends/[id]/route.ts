import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { rlsCanSeeBlend } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendParams } from '@/lib/blend/schemas';
import { deleteBlend, memberBlend, shelvesOrPending } from '@/lib/blend/service';
import { toBlendView } from '@/lib/blend/view';
import { logError } from '@/lib/ops/log.server';
import { track } from '@/lib/ops/track.server';
import { hydrateShelves, shelfFilmIds } from '@/lib/recs/hydrate';
import { filmTexts, tmdbLocale } from '@/lib/recs/texts.server';

export const maxDuration = 60;

/**
 * GET ?locale=id -> hasil blend + 4 rak (sinopsis sesuai bahasa). Cuma anggota.
 * Rak gagal dihitung (TMDB mati) nggak bikin hasil gagal: rak kosong + `shelvesPending: true`.
 */
export const GET = route({ name: 'blends.get', auth: 'user', limit: 'userRead', params: blendParams }, async ({ request, user, params }) => {
  if (!(await rlsCanSeeBlend(params.id))) throw new HttpError('not_found', 404);
  const repo = supabaseBlendRepo();
  const blend = await memberBlend(repo, params.id, user.id);
  if (blend.status !== 'accepted' || !blend.inviteeId) throw new HttpError('not_found', 404);
  const { shelves, pending } = await shelvesOrPending(repo, supabaseBlendComputer(), blend, (e) => logError('blends.get.shelves', e));
  const locale = tmdbLocale(request.nextUrl.searchParams.get('locale'));
  const ids = shelfFilmIds(shelves);
  const [texts, fallback, a, b] = await Promise.all([
    filmTexts(ids, locale),
    locale === 'en-US' ? Promise.resolve(new Map()) : filmTexts(ids, 'en-US'),
    repo.member(blend.inviterId),
    repo.member(blend.inviteeId),
  ]);
  const view = toBlendView(blend, hydrateShelves(shelves, texts, locale === 'en-US' ? texts : fallback), user.id, { a, b }, pending);
  if (!view) throw new HttpError('not_found', 404);
  return NextResponse.json(view);
});

/** DELETE -> hapus blend (atau batalin undangan) + semua turunannya. Anggota mana pun boleh. */
export const DELETE = route({ name: 'blends.delete', auth: 'user', limit: 'userWrite', params: blendParams }, async ({ user, params }) => {
  if (!(await rlsCanSeeBlend(params.id))) throw new HttpError('not_found', 404);
  await deleteBlend(supabaseBlendRepo(), params.id, user.id);
  track('blend_deleted', user.id);
  return new NextResponse(null, { status: 204 });
});
