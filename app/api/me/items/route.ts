import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { currentLoadout, itemsForUser } from '@/lib/items/catalog.server';
import { grantItems, userWatches } from '@/lib/items/grant.server';
import { logError } from '@/lib/ops/log.server';
import { progressFor } from '@/lib/items/progress.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout } from '@/lib/profile/public';

/**
 * GET -> isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang.
 * Item starter gratis buat semua (owned = true). Item selera dikasih pas import; di sini cuma nyusulin yang
 * syaratnya udah kepenuhi tapi belum masuk inventori (import sebelum A5, atau pemberian waktu import gagal).
 */
export const GET = route({ name: 'me.items', auth: 'user', limit: 'userRead' }, async ({ user }) => {
  const [progress, { items, owned }, loadout] = await Promise.all([
    userWatches(user.id).then(progressFor),
    itemsForUser(),
    currentLoadout(user.id),
  ]);
  const missing = progress.filter((p) => p.unlocked && !owned.has(p.itemId)).map((p) => p.itemId);
  if (missing.length) {
    try {
      await grantItems(user.id, missing);
      const now = new Date().toISOString();
      for (const id of missing) owned.set(id, now);
    } catch (error) {
      logError('me.items.grant', error);
    }
  }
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
