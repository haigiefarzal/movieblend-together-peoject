import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export interface CatalogItem {
  id: string;
  slug: string;
  nameKey: string;
  kind: string;
  rarity: string;
  source: string;
  premium: boolean;
  frame2d: unknown;
  rig2d: unknown;
  unlock: { rule: string; target: number } | null;
  /** Harga koin (null = nggak dijual pakai koin). */
  priceCoins: number | null;
  /** Koleksi (`film` = kostum film, bisa dicoba selama trial 14 hari). */
  collection: 'film' | null;
  /** slug film buat ngelompokin, mis. `fight-club`. */
  film: string | null;
  tmdbId: number | null;
}

/** Katalog aktif + item yang dimiliki user (pakai sesi user: RLS cuma ngasih inventori sendiri). */
export async function itemsForUser(): Promise<{ items: CatalogItem[]; owned: Map<string, string> }> {
  const supabase = await createClient();
  const [{ data: items, error }, { data: inv, error: invError }] = await Promise.all([
    supabase.from('items').select('id, slug, name_key, kind, rarity, source, premium, frame2d, rig2d, unlock_rule, unlock_target, price_coins, collection, film, tmdb_id').order('kind').order('slug'),
    supabase.from('inventory').select('item_id, acquired_at'),
  ]);
  if (error) throw error;
  if (invError) throw invError;
  return {
    items: (items ?? []).map((i) => ({
      id: i.id,
      slug: i.slug,
      nameKey: i.name_key,
      kind: i.kind,
      rarity: i.rarity,
      source: i.source,
      premium: i.premium,
      frame2d: i.frame2d,
      rig2d: i.rig2d,
      unlock: i.unlock_rule && i.unlock_target ? { rule: i.unlock_rule, target: i.unlock_target } : null,
      priceCoins: i.price_coins,
      collection: i.collection,
      film: i.film,
      tmdbId: i.tmdb_id,
    })),
    owned: new Map((inv ?? []).map((r) => [r.item_id, r.acquired_at])),
  };
}

export async function currentLoadout(userId: string): Promise<unknown> {
  const { data, error } = await createAdminClient().from('profiles').select('loadout').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data?.loadout ?? null;
}
