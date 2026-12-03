import type { EngineWatch, FilmCatalog } from '@/lib/engine/types';

/**
 * Aturan unlock "Item Selera" dari data film sendiri (A5). Format rule (sama dengan constraint di migration):
 *   genre:<tmdbGenreId>:watched  -> jumlah film genre itu yang ditonton
 *   rating4plus:count            -> jumlah film yang dikasih >= 4 bintang
 *   decades:distinct             -> jumlah dekade berbeda dari film yang ditonton
 *   week:watched:max             -> film terbanyak yang ditonton dalam 7 hari mana pun
 */

export interface UnlockableItem {
  id: string;
  slug: string;
  unlockRule: string;
  unlockTarget: number;
}

export interface UnlockProgress {
  itemId: string;
  slug: string;
  current: number;
  target: number;
  unlocked: boolean;
  /** Buat teks "tinggal 12 lagi". */
  remaining: number;
}

const RULE = /^(?:genre:(\d+):watched|rating4plus:count|decades:distinct|week:watched:max)$/;

/** Film terbanyak dalam jendela 7 hari (tanggal nonton). */
export function maxWatchedInWeek(watches: readonly EngineWatch[]): number {
  const days = watches
    .map((w) => (w.watchedOn ? Date.parse(`${w.watchedOn}T00:00:00Z`) / 86_400_000 : NaN))
    .filter((d) => Number.isFinite(d))
    .sort((a, b) => a - b);
  let best = 0;
  for (let i = 0, j = 0; j < days.length; j++) {
    while ((days[j] as number) - (days[i] as number) >= 7) i++;
    best = Math.max(best, j - i + 1);
  }
  return best;
}

export function ruleValue(rule: string, watches: readonly EngineWatch[], catalog: FilmCatalog): number | null {
  const m = RULE.exec(rule);
  if (!m) return null; // aturan nggak dikenal -> nggak pernah kebuka
  if (m[1]) {
    const genre = Number(m[1]);
    return watches.filter((w) => catalog.get(w.tmdbId)?.genreIds.includes(genre)).length;
  }
  if (rule === 'rating4plus:count') return watches.filter((w) => (w.rating ?? 0) >= 4).length;
  if (rule === 'decades:distinct') {
    return new Set(
      watches
        .map((w) => catalog.get(w.tmdbId)?.year)
        .filter((y): y is number => typeof y === 'number' && y > 0)
        .map((y) => Math.floor(y / 10)),
    ).size;
  }
  return maxWatchedInWeek(watches);
}

export function evaluateUnlocks(items: readonly UnlockableItem[], watches: readonly EngineWatch[], catalog: FilmCatalog): UnlockProgress[] {
  return items.map((item) => {
    const value = ruleValue(item.unlockRule, watches, catalog);
    const current = value ?? 0;
    const unlocked = value !== null && current >= item.unlockTarget;
    return { itemId: item.id, slug: item.slug, current, target: item.unlockTarget, unlocked, remaining: Math.max(0, item.unlockTarget - current) };
  });
}
