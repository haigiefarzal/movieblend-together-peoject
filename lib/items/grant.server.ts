import 'server-only';
import type { EngineWatch } from '@/lib/engine/types';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadCatalog } from '@/lib/tmdb/details.server';
import { evaluateUnlocks, type UnlockProgress } from './unlock';

/** Item selera aktif dari katalog. */
export async function tasteItems() {
  const db = createAdminClient();
  const { data, error } = await db.from('items').select('id, slug, unlock_rule, unlock_target').eq('source', 'taste').eq('active', true);
  if (error) throw error;
  return (data ?? [])
    .filter((i): i is typeof i & { unlock_rule: string; unlock_target: number } => Boolean(i.unlock_rule && i.unlock_target))
    .map((i) => ({ id: i.id, slug: i.slug, unlockRule: i.unlock_rule, unlockTarget: i.unlock_target }));
}

/**
 * Hitung progres item selera dari tontonan user dan masukin yang kebuka ke inventori (service role:
 * client nggak pernah bisa ngasih item ke dirinya sendiri). Dipanggil tiap selesai import ZIP/RSS.
 */
export async function evaluateAndGrant(userId: string, watches: readonly EngineWatch[]): Promise<UnlockProgress[]> {
  const db = createAdminClient();
  const [items, catalog] = await Promise.all([tasteItems(), loadCatalog(watches.map((w) => w.tmdbId))]);
  const progress = evaluateUnlocks(items, watches, catalog);
  await grantItems(userId, progress.filter((p) => p.unlocked).map((p) => p.itemId), db);
  return progress;
}

/** Masukin item ke inventori (idempotent). Cuma buat item yang syaratnya udah dicek server. */
export async function grantItems(userId: string, itemIds: readonly string[], db = createAdminClient()): Promise<void> {
  if (!itemIds.length) return;
  const rows = itemIds.map((item_id) => ({ user_id: userId, item_id }));
  const { error } = await db.from('inventory').upsert(rows, { onConflict: 'user_id,item_id', ignoreDuplicates: true });
  if (error) throw error;
}

/** Tontonan user (buat evaluasi unlock). */
export async function userWatches(userId: string): Promise<EngineWatch[]> {
  const db = createAdminClient();
  const out: EngineWatch[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('watches').select('tmdb_id, rating, liked, watched_on').eq('user_id', userId).order('tmdb_id').range(from, from + 999);
    if (error) throw error;
    for (const w of data ?? []) out.push({ tmdbId: w.tmdb_id, rating: w.rating === null ? undefined : Number(w.rating), liked: w.liked, watchedOn: w.watched_on ?? undefined });
    if ((data ?? []).length < 1000) break;
  }
  return out;
}
