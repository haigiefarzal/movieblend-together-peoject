import 'server-only';
import { logError } from '@/lib/ops/log.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { currentLoadout, itemsForUser, type CatalogItem } from './catalog.server';
import { grantItems, userWatches } from './grant.server';
import { progressFor } from './progress.server';

export interface WardrobeCatalogItem extends CatalogItem {
  owned: boolean;
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
}

/**
 * Isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang.
 * Item starter gratis buat semua (owned = true). Item selera dikasih pas import; di sini cuma nyusulin yang
 * syaratnya udah kepenuhi tapi belum masuk inventori (import sebelum A5, atau pemberian waktu import gagal).
 *
 * Dipakai GET /api/me/items DAN halaman /wardrobe (server component), biar dua-duanya selalu sama.
 */
export async function wardrobeFor(userId: string): Promise<{ loadout: PublicLoadout; items: WardrobeCatalogItem[] }> {
  const [progress, { items, owned }, loadout] = await Promise.all([
    userWatches(userId).then(progressFor),
    itemsForUser(),
    currentLoadout(userId),
  ]);
  const missing = progress.filter((p) => p.unlocked && !owned.has(p.itemId)).map((p) => p.itemId);
  if (missing.length) {
    try {
      await grantItems(userId, missing);
      const now = new Date().toISOString();
      for (const id of missing) owned.set(id, now);
    } catch (error) {
      logError('me.items.grant', error);
    }
  }
  const byItem = new Map(progress.map((p) => [p.itemId, p]));
  return {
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
  };
}
