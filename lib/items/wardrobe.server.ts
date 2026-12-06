import 'server-only';
import { logError } from '@/lib/ops/log.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { createAdminClient } from '@/lib/supabase/admin';
import { isItemAdmin } from './admin.server';
import { currentLoadout, itemsForUser, type CatalogItem } from './catalog.server';
import { grantItems, userWatches } from './grant.server';
import { progressFor } from './progress.server';
import { costumeTrial, type CostumeTrial } from './trial';

export interface WardrobeCatalogItem extends CatalogItem {
  owned: boolean;
  /** Boleh dipasang sekarang: dimiliki, atau kostum film selama trial 14 hari. */
  wearable: boolean;
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
}

export interface Wardrobe {
  loadout: PublicLoadout;
  items: WardrobeCatalogItem[];
  /** Saldo koin (boleh minus setelah refund paket koin). */
  coins: number;
  /** Trial kostum film (null kalau profil nggak ketemu, atau admin: nggak butuh trial). */
  trial: CostumeTrial | null;
}

/**
 * Isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang
 * + saldo koin + trial kostum film. Item starter gratis buat semua (owned = true). Item selera dikasih pas import; di sini
 * cuma nyusulin yang syaratnya udah kepenuhi tapi belum masuk inventori (import sebelum A5, atau pemberian waktu import gagal).
 *
 * Trial habis: kostum film yang belum dibeli dilepas dulu (`release_unowned_items`, juga item bekas admin), baru loadout
 * dibaca. Cron harian (`cleanup_expired`) ngelepas kostum film buat semua orang; di sini biar yang buka Ruang Ganti langsung bener.
 *
 * Admin item (`admins`, docs/security.md): semua item aktif dianggap dimiliki (tanpa nulis inventori), trial disembunyiin.
 *
 * Dipakai GET /api/me/items DAN halaman /wardrobe (server component), biar dua-duanya selalu sama.
 */
export async function wardrobeFor(userId: string, now: Date = new Date()): Promise<Wardrobe> {
  const admin = createAdminClient();
  const released = admin
    .rpc('release_unowned_items', { p_user: userId })
    .then(({ error }) => {
      if (error) logError('me.items.release', error);
    });
  const [progress, { items, owned }, trialEnds, coins, loadout, everything] = await Promise.all([
    userWatches(userId).then(progressFor),
    itemsForUser(),
    admin.rpc('costume_trial_ends', { p_user: userId }).then(({ data, error }) => {
      if (error) throw error;
      return data;
    }),
    admin
      .from('coin_wallets')
      .select('balance')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) throw error;
        return data?.balance ?? 0;
      }),
    released.then(() => currentLoadout(userId)),
    isItemAdmin(userId),
  ]);
  const missing = progress.filter((p) => p.unlocked && !owned.has(p.itemId)).map((p) => p.itemId);
  if (missing.length) {
    try {
      await grantItems(userId, missing);
      const stamp = new Date().toISOString();
      for (const id of missing) owned.set(id, stamp);
    } catch (error) {
      logError('me.items.grant', error);
    }
  }
  const trial = everything ? null : costumeTrial(trialEnds, now);
  const byItem = new Map(progress.map((p) => [p.itemId, p]));
  return {
    loadout: sanitizeLoadout(loadout, pfpPrefix()),
    coins,
    trial,
    items: items.map((i) => {
      const p = byItem.get(i.id);
      const isOwned = everything || i.source === 'starter' || owned.has(i.id);
      return {
        ...i,
        owned: isOwned,
        wearable: isOwned || (i.collection === 'film' && trial?.active === true),
        acquiredAt: owned.get(i.id) ?? null,
        progress: p ? { current: p.current, target: p.target, remaining: p.remaining } : null,
      };
    }),
  };
}
