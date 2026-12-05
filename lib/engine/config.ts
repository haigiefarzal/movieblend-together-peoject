/**
 * Angka-angka mesin skor (docs/engine.md). k & c = kalibrasi sigmoid.
 * Nilai sementara dari profil sintetis (A vs A ≥ 97, acak 35–55); ganti pakai hasil `pnpm engine:calibrate`.
 */
export const ENGINE_CONFIG = {
  k: 8,
  c: 0.51,
  weights: { R: 0.35, O: 0.2, D: 0.3, V: 0.15 },
  /** Film yang dirating berdua di bawah ini → bobot adaptif. */
  adaptiveBelow: 10,
  adaptiveWeights: { R: 0.15, O: 0.2, D: 0.45, V: 0.15 },
  /** Shrinkage Pearson: n / (n + shrink). */
  shrink: 10,
} as const;

export type EngineConfig = {
  k: number;
  c: number;
  weights: { R: number; O: number; D: number; V: number };
  adaptiveBelow: number;
  adaptiveWeights: { R: number; O: number; D: number; V: number };
  shrink: number;
};
