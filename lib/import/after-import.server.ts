import 'server-only';
import { after } from 'next/server';
import { evaluateAndGrant, userWatches } from '@/lib/items/grant.server';
import { logError } from '@/lib/ops/log.server';
import { enrichFilms } from '@/lib/tmdb/details.server';

/** Item selera yang kebuka (slug). Gagal di sini nggak bikin import gagal. */
export async function unlockAfterImport(userId: string): Promise<string[]> {
  try {
    return (await evaluateAndGrant(userId, await userWatches(userId))).filter((p) => p.unlocked).map((p) => p.slug);
  } catch (error) {
    logError('import.unlock', error);
    return [];
  }
}

/**
 * Lengkapi data film (sutradara, negara, keyword, …) dari TMDB SETELAH respons import terkirim,
 * jadi pas undangan diterima nanti mesin skor nggak perlu nunggu ratusan request TMDB.
 */
export function enrichLater(tmdbIds: readonly number[]) {
  const ids = [...new Set(tmdbIds)];
  if (!ids.length) return;
  after(() => enrichFilms(ids).catch((error: unknown) => logError('import.enrich', error)));
}

/** Kelompok jumlah film buat analitik (bukan angka persis). */
export function sizeBucket(n: number): string {
  if (n < 50) return '<50';
  if (n < 200) return '50-199';
  if (n < 500) return '200-499';
  if (n < 1000) return '500-999';
  return '1000+';
}
