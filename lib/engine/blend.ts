import type { BlendResult, Relationship } from '@/lib/types';
import { ENGINE_CONFIG, type EngineConfig } from './config';
import { computePersonas } from './persona';
import { computeReasons } from './reasons';
import { calibrated, rawScore, subScores } from './score';
import { tierFor } from './tier';
import type { EngineProfile, FilmCatalog } from './types';

export type BlendScore = Omit<BlendResult, 'shelves'> & { coRatedCount: number };

/** Kalau pilihan A dan B beda, pakai bestie (docs/naming.md). */
export function agreeRelationship(a: Relationship, b: Relationship): Relationship {
  return a === b ? a : 'bestie';
}

export function confidenceFor(a: EngineProfile, b: EngineProfile, coRatedCount: number): BlendResult['confidence'] {
  const bothZip = a.source === 'zip' && b.source === 'zip';
  if (coRatedCount >= 30 || (bothZip && coRatedCount >= 15)) return 'high';
  if (coRatedCount >= 10 || (a.watches.length >= 40 && b.watches.length >= 40)) return 'medium';
  return 'low';
}

/**
 * Hitung skor blend dua orang (tanpa rak; rak dari lib/recs). Murni: nggak ada I/O.
 * Panggil HANYA setelah dua pihak setuju (A4).
 */
export function computeBlend(
  a: EngineProfile,
  b: EngineProfile,
  catalog: FilmCatalog,
  relationship: Relationship,
  cfg: EngineConfig = ENGINE_CONFIG,
): BlendScore {
  const { sub, coRatedCount } = subScores(a, b, catalog, cfg);
  const score = calibrated(rawScore(sub, coRatedCount, cfg), cfg);
  return {
    score,
    confidence: confidenceFor(a, b, coRatedCount),
    sub,
    tier: tierFor(score),
    relationship,
    reasons: computeReasons(a, b, catalog),
    personas: computePersonas(a, b, catalog),
    coRatedCount,
  };
}
