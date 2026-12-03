import { NextResponse, type NextRequest } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { blendErrorResponse, rlsCanSeeBlend } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId } from '@/lib/blend/schemas';
import { deleteBlend, memberBlend, shelvesFor } from '@/lib/blend/service';
import { toBlendView } from '@/lib/blend/view';
import { hydrateShelves, shelfFilmIds } from '@/lib/recs/hydrate';
import { filmTexts, tmdbLocale } from '@/lib/recs/texts.server';

type Ctx = { params: Promise<{ id: string }> };

/** GET ?locale=id -> hasil blend + 4 rak (sinopsis sesuai bahasa). Cuma anggota. */
export async function GET(request: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const id = blendId.safeParse((await params).id);
  if (!id.success || !(await rlsCanSeeBlend(id.data))) return fail('not_found', 404);
  try {
    const repo = supabaseBlendRepo();
    const blend = await memberBlend(repo, id.data, auth.user.id);
    if (blend.status !== 'accepted' || !blend.inviteeId) return fail('not_found', 404);
    const shelves = await shelvesFor(repo, supabaseBlendComputer(), blend);
    const locale = tmdbLocale(request.nextUrl.searchParams.get('locale'));
    const ids = shelfFilmIds(shelves);
    const [texts, fallback, a, b] = await Promise.all([
      filmTexts(ids, locale),
      locale === 'en-US' ? Promise.resolve(new Map()) : filmTexts(ids, 'en-US'),
      repo.member(blend.inviterId),
      repo.member(blend.inviteeId),
    ]);
    const view = toBlendView(blend, hydrateShelves(shelves, texts, locale === 'en-US' ? texts : fallback), auth.user.id, { a, b });
    return view ? NextResponse.json(view) : fail('not_found', 404);
  } catch (error) {
    return blendErrorResponse(error);
  }
}

/** DELETE -> hapus blend (atau batalin undangan) + semua turunannya. Anggota mana pun boleh. */
export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const id = blendId.safeParse((await params).id);
  if (!id.success || !(await rlsCanSeeBlend(id.data))) return fail('not_found', 404);
  try {
    await deleteBlend(supabaseBlendRepo(), id.data, auth.user.id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return blendErrorResponse(error);
  }
}
