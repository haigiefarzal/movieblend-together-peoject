import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { supabaseBlendComputer } from '@/lib/blend/compute.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId } from '@/lib/blend/schemas';
import { isMember, shelvesFor } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';
import { routing } from '@/i18n/routing';
import { publicEnv } from '@/lib/env';
import { shareCardData } from '@/lib/share/render/data';
import { SHARE_FORMATS, type ShareFormat } from '@/lib/share/render/formats';
import { renderShareCard } from '@/lib/share/render/render.server';
import { getUser } from '@/lib/supabase/server';

export const maxDuration = 30;

const params = z.object({ blendId, format: z.enum(Object.keys(SHARE_FORMATS) as [ShareFormat, ...ShareFormat[]]) });

const ALLOWED_QUERY = new Set(['locale', 'scale']);

/**
 * GET /api/share/<blendId>/<story|post|x|og>?locale=id&scale=2 -> PNG.
 * Boleh dibuka publik HANYA kalau DUA anggota setuju (share.public = effectiveShare); selain itu cuma anggota.
 * Kartu publik di-cache CDN 5 menit aja, biar setelah dimatiin/dihapus cepat hilang.
 * Biaya: query lain ditolak (biar `&v=acak` nggak bisa ngelewatin cache CDN), `scale=2` cuma buat anggota,
 * dan pengunjung anonim nggak pernah memicu hitung ulang rak (pakai cache yang ada, basi pun nggak apa-apa).
 */
export const GET = route({ name: 'share.render', auth: 'public', limit: 'shareImage', params }, async ({ request, params: p }) => {
  const q = request.nextUrl.searchParams;
  if ([...q.keys()].some((k) => !ALLOWED_QUERY.has(k))) throw new HttpError('not_found', 404);
  const locale = routing.locales.find((l) => l === q.get('locale')) ?? routing.defaultLocale;
  const wantsLarge = q.get('scale') === '2';

  const repo = supabaseBlendRepo();
  const blend = await repo.findById(p.blendId);
  if (!blend || blend.status !== 'accepted' || !blend.inviteeId) throw new HttpError('not_found', 404);
  const user = !blend.share.public || wantsLarge ? await getUser() : null;
  const member = Boolean(user && isMember(blend, user.id));
  if (!blend.share.public && !member) throw new HttpError('not_found', 404);
  const scale = wantsLarge && member ? 2 : 1;

  // identity(), bukan member(): kartu cuma butuh nama + warna selera, jangan muat ribuan tontonan tiap render.
  const [a, b, shelves] = await Promise.all([
    repo.identity(blend.inviterId),
    repo.identity(blend.inviteeId),
    member
      ? shelvesFor(repo, supabaseBlendComputer(), blend).catch(() => null)
      : repo.getShelves(blend.id).then((c) => c?.shelves ?? null, () => null),
  ]);
  const messages = (await import(`@/messages/${locale}.json`)).default;
  const data = shareCardData({
    blend,
    shelves,
    usernames: { a: a?.username ?? null, b: b?.username ?? null },
    signatureColors: { a: a?.signatureColor, b: b?.signatureColor },
    format: p.format,
    scale,
    locale,
    messages,
    siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
  });
  if (!data) throw new HttpError('not_found', 404);
  track('share_rendered', user?.id ?? null, { format: p.format, public: blend.share.public });
  return renderShareCard(data, {
    // Versi anggota (bisa scale 2, bisa rak baru) nggak boleh ke-cache bareng versi publik.
    'Cache-Control': blend.share.public && !user ? 'public, max-age=60, s-maxage=300' : 'private, no-store',
  });
});
