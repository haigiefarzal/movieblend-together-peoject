import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId } from '@/lib/blend/schemas';
import { isMember, shelvesFor } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';
import { routing } from '@/i18n/routing';
import { shareCardData } from '@/lib/share/render/data';
import { SHARE_FORMATS, type ShareFormat } from '@/lib/share/render/formats';
import { renderShareCard } from '@/lib/share/render/render.server';
import { getUser } from '@/lib/supabase/server';

export const maxDuration = 30;

const params = z.object({ blendId, format: z.enum(Object.keys(SHARE_FORMATS) as [ShareFormat, ...ShareFormat[]]) });

/**
 * GET /api/share/<blendId>/<story|post|x|og>?locale=id&scale=2 -> PNG.
 * Boleh dibuka publik HANYA kalau anggota nyalain share.public; selain itu cuma anggota (sesi login).
 * Kartu publik di-cache CDN 5 menit aja, biar setelah dimatiin/dihapus cepat hilang.
 */
export const GET = route({ name: 'share.render', auth: 'public', limit: 'shareImage', params }, async ({ request, params: p }) => {
  const q = request.nextUrl.searchParams;
  const locale = routing.locales.find((l) => l === q.get('locale')) ?? routing.defaultLocale;
  const scale = q.get('scale') === '2' ? 2 : 1;

  const repo = supabaseBlendRepo();
  const blend = await repo.findById(p.blendId);
  if (!blend || blend.status !== 'accepted' || !blend.inviteeId) throw new HttpError('not_found', 404);
  const user = blend.share.public ? null : await getUser();
  if (!blend.share.public && (!user || !isMember(blend, user.id))) throw new HttpError('not_found', 404);

  const [a, b, shelves] = await Promise.all([
    repo.member(blend.inviterId),
    repo.member(blend.inviteeId),
    shelvesFor(repo, supabaseBlendComputer(), blend).catch(() => null),
  ]);
  const messages = (await import(`@/messages/${locale}.json`)).default;
  const data = shareCardData({ blend, shelves, usernames: { a: a?.username ?? null, b: b?.username ?? null }, format: p.format, scale, locale, messages });
  if (!data) throw new HttpError('not_found', 404);
  track('share_rendered', user?.id ?? null, { format: p.format, public: blend.share.public });
  return renderShareCard(data, {
    'Cache-Control': blend.share.public ? 'public, max-age=60, s-maxage=300' : 'private, no-store',
  });
});
