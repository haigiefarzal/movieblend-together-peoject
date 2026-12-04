/**
 * Perkiraan cocok di kartu Lobi (MiniProfileCard.estimatedMatch). CUMA dari data publik target: top 4 Rak Film
 * (kalau kebuka buat yang lihat) + persona. Angka asli cuma lewat Blend (dua-duanya setuju), jadi ini sengaja kasar,
 * dibulatin ke 5, dan dibatasi 10..90 biar nggak kebaca kayak skor Blend.
 */
export interface EstimateInput {
  viewerPersona: string | null;
  targetPersona: string;
  /** tmdbId top 4 target (kosong kalau Rak Film target nggak kebuka buat yang lihat). */
  top4: readonly number[];
  /** Rating yang lihat buat film top 4 itu (null = udah nonton tanpa rating). Film yang belum ditonton nggak ada di map. */
  viewerRatings: ReadonlyMap<number, number | null>;
}

export function estimateMatch({ viewerPersona, targetPersona, top4, viewerRatings }: EstimateInput): number | undefined {
  const samePersona = viewerPersona !== null && viewerPersona === targetPersona && targetPersona !== 'eclectic';
  if (top4.length === 0) return samePersona ? 60 : undefined;
  let score = 45 + (samePersona ? 15 : 0);
  for (const id of top4) {
    if (!viewerRatings.has(id)) continue;
    const rating = viewerRatings.get(id) ?? null;
    if (rating === null) score += 4;
    else if (rating >= 4) score += 8;
    else if (rating >= 3) score += 3;
    else if (rating <= 2) score -= 6;
  }
  return Math.min(90, Math.max(10, Math.round(score / 5) * 5));
}
