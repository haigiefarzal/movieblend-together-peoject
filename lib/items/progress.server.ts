import 'server-only';
import type { EngineWatch } from '@/lib/engine/types';
import { loadCatalog } from '@/lib/tmdb/details.server';
import { tasteItems } from './grant.server';
import { evaluateUnlocks, type UnlockProgress } from './unlock';

/** Progres item selera tanpa nulis apa pun (buat halaman Ruang Ganti). */
export async function progressFor(watches: readonly EngineWatch[]): Promise<UnlockProgress[]> {
  const [items, catalog] = await Promise.all([tasteItems(), loadCatalog(watches.map((w) => w.tmdbId))]);
  return evaluateUnlocks(items, watches, catalog);
}
