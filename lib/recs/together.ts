/**
 * Skor "Tonton Bareng": satu-satunya cara ngurutin rekomendasi buat dua orang.
 * 60% dari prediksi terendah (biar nggak ada yang tersiksa) + 40% rata-rata.
 * Input dan output 0..1. Spesifikasi lengkap: docs/recs.md.
 */
export const TOGETHER_WEIGHT_MIN = 0.6;
export const TOGETHER_WEIGHT_MEAN = 0.4;

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export function togetherScore(forA: number, forB: number): number {
  const a = clamp01(forA);
  const b = clamp01(forB);
  return TOGETHER_WEIGHT_MIN * Math.min(a, b) + TOGETHER_WEIGHT_MEAN * ((a + b) / 2);
}

/** Urut dari skor tertinggi. Kalau skor sama, urutan asli dipertahankan. */
export function rankTogether<T extends { forA: number; forB: number }>(recs: readonly T[]): T[] {
  return recs
    .map((rec, index) => ({ rec, index, score: togetherScore(rec.forA, rec.forB) }))
    .sort((x, y) => y.score - x.score || x.index - y.index)
    .map(({ rec }) => rec);
}

/** Link "Buka di Letterboxd" dari TMDB id. */
export function letterboxdUrl(tmdbId: number): string {
  return `https://letterboxd.com/tmdb/${Math.trunc(tmdbId)}`;
}
