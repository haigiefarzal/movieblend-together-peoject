import 'server-only';
import { toWardrobeItems, type WardrobeItem } from '@/components/identity/wardrobe';
import { billingConfig } from '@/lib/billing/config.server';
import { wardrobeFor } from '@/lib/items/wardrobe.server';
import type { PublicLoadout } from '@/lib/profile/public';
import { createClient } from '@/lib/supabase/server';

export interface WardrobeData {
  loadout: PublicLoadout;
  items: WardrobeItem[];
  billingEnabled: boolean;
}

/**
 * Data halaman Ruang Ganti (Orang B tiruan/haigie). Katalog + kepemilikan + progres dari `wardrobeFor` (sama dengan
 * GET /api/me/items). Produk toko cuma dibaca kalau bayar nyala (`billingConfig`), pakai sesi user (RLS: produk aktif
 * boleh dibaca, kolom polar_product_id nggak di-grant). Harga cuma buat tampilan; checkout tetap dari server.
 */
export async function loadWardrobe(userId: string): Promise<WardrobeData> {
  const billingEnabled = billingConfig() !== null;
  const [{ loadout, items }, products] = await Promise.all([wardrobeFor(userId), billingEnabled ? activeProducts() : Promise.resolve([])]);
  return { loadout, items: toWardrobeItems(items, products), billingEnabled };
}

async function activeProducts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('products').select('sku, item_id, price_cents, currency').eq('active', true);
  if (error) throw error;
  return (data ?? []).map((p) => ({ sku: p.sku, itemId: p.item_id, priceCents: p.price_cents, currency: p.currency }));
}
