import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { currentLoadout, itemsForUser } from '@/lib/items/catalog.server';
import { userWatches } from '@/lib/items/grant.server';
import { progressFor } from '@/lib/items/progress.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout } from '@/lib/profile/public';

/**
 * GET -> isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang.
 * Item starter gratis buat semua (owned = true). Cuma baca: item selera dikasih pas import, bukan pas halaman dibuka.
 */
export const GET = route({ name: 'me.items', auth: 'user', limit: 'userRead' }, async ({ user }) => {
  const [progress, { items, owned }, loadout] = await Promise.all([
    userWatches(user.id).then(progressFor),
    itemsForUser(),
    currentLoadout(user.id),
  ]);
  const byItem = new Map(progress.map((p) => [p.itemId, p]));
  return NextResponse.json({
    loadout: sanitizeLoadout(loadout, pfpPrefix()),
    items: items.map((i) => {
      const p = byItem.get(i.id);
      return {
        ...i,
        owned: i.source === 'starter' || owned.has(i.id),
        acquiredAt: owned.get(i.id) ?? null,
        progress: p ? { current: p.current, target: p.target, remaining: p.remaining } : null,
      };
    }),
  });
});
