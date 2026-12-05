import 'server-only';
import { toWardrobeItems, type CoinPack, type WardrobeItem } from '@/components/identity/wardrobe';
import { billingConfig } from '@/lib/billing/config.server';
import type { CostumeTrial } from '@/lib/items/trial';
import { wardrobeFor } from '@/lib/items/wardrobe.server';
import type { PublicLoadout } from '@/lib/profile/public';
import { createClient } from '@/lib/supabase/server';

export interface WardrobeData {
  loadout: PublicLoadout;
  items: WardrobeItem[];
  billingEnabled: boolean;
  /** Saldo koin (server). */
  coins: number;
  /** Trial kostum film 14 hari sejak daftar. */
  trial: CostumeTrial | null;
  /** Paket koin aktif (kosong kalau bayar mati). */
  coinPacks: CoinPack[];
}

/**
 * Data halaman Ruang Ganti (Orang B tiruan/haigie). Katalog + kepemilikan + progres + saldo koin + trial dari `wardrobeFor`
 * (sama dengan GET /api/me/items). Produk toko (item premium + paket koin) cuma dibaca kalau bayar nyala (`billingConfig`),
 * pakai sesi user (RLS: produk aktif boleh dibaca, kolom polar_product_id nggak di-grant). Harga cuma buat tampilan;
 * checkout tetap dari server.
 */
export async function loadWardrobe(userId: string): Promise<WardrobeData> {
  const billingEnabled = billingConfig() !== null;
  const [{ loadout, items, coins, trial }, products] = await Promise.all([wardrobeFor(userId), billingEnabled ? activeProducts() : Promise.resolve([])]);
  const itemProducts = products.flatMap((p) => (p.itemId ? [{ sku: p.sku, itemId: p.itemId, priceCents: p.priceCents, currency: p.currency }] : []));
  const coinPacks = products
    .flatMap((p) => (p.coins !== null && p.coins > 0 ? [{ sku: p.sku, coins: p.coins, priceCents: p.priceCents, currency: p.currency }] : []))
    .sort((a, b) => a.coins - b.coins);
  return { loadout, items: toWardrobeItems(items, itemProducts), billingEnabled, coins, trial, coinPacks };
}

async function activeProducts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('products').select('sku, item_id, coins, price_cents, currency').eq('active', true);
  if (error) throw error;
  return (data ?? []).map((p) => ({ sku: p.sku, itemId: p.item_id, coins: p.coins, priceCents: p.price_cents, currency: p.currency }));
}
