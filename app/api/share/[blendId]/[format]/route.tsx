import type { NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId } from '@/lib/blend/schemas';
import { isMember, shelvesFor } from '@/lib/blend/service';
import { routing } from '@/i18n/routing';
import { shareCardData } from '@/lib/share/render/data';
import { isShareFormat } from '@/lib/share/render/formats';
import { renderShareCard } from '@/lib/share/render/render.server';
import { getUser } from '@/lib/supabase/server';

/**
 * GET /api/share/<blendId>/<story|post|x|og>?locale=id&scale=2 -> PNG.
 * Boleh dibuka publik HANYA kalau anggota nyalain share.public; selain itu cuma anggota (sesi login).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ blendId: string; format: string }> }) {
  const { blendId: rawId, format } = await params;
  const id = blendId.safeParse(rawId);
  if (!id.success || !isShareFormat(format)) return fail('not_found', 404);
  const q = request.nextUrl.searchParams;
  const locale = routing.locales.find((l) => l === q.get('locale')) ?? routing.defaultLocale;
  const scale = q.get('scale') === '2' ? 2 : 1;

  try {
    const repo = supabaseBlendRepo();
    const blend = await repo.findById(id.data);
    if (!blend || blend.status !== 'accepted' || !blend.inviteeId) return fail('not_found', 404);
    const user = blend.share.public ? null : await getUser();
    if (!blend.share.public && (!user || !isMember(blend, user.id))) return fail('not_found', 404);

    const [a, b, shelves] = await Promise.all([
      repo.member(blend.inviterId),
      repo.member(blend.inviteeId),
      shelvesFor(repo, supabaseBlendComputer(), blend).catch(() => null),
    ]);
    const messages = (await import(`@/messages/${locale}.json`)).default;
    const data = shareCardData({ blend, shelves, usernames: { a: a?.username ?? null, b: b?.username ?? null }, format, scale, locale, messages });
    if (!data) return fail('not_found', 404);
    return renderShareCard(data, {
      // Kartu publik boleh di-cache CDN sebentar; kartu privat jangan.
      'Cache-Control': blend.share.public ? 'public, max-age=300, s-maxage=3600' : 'private, no-store',
    });
  } catch (error) {
    console.error('share render failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
