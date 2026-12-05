import { calibrated } from './score';

/**
 * Kalibrasi k & c dari pasangan asli (docs/engine.md):
 * cari k, c yang bikin skor mesin paling dekat ke nilai manusia × 10 (least squares),
 * dengan syarat tiap orang vs dirinya sendiri >= 97.
 * Spearman dilaporkan terpisah: sigmoid nggak ngubah urutan, jadi Spearman ngukur kualitas
 * urutan mesin (bobot R/O/D), bukan k & c.
 */

export interface CalibrationPair {
  raw: number; // rawScore mesin
  human: number; // 1..10
}

function ranks(xs: readonly number[]): number[] {
  const sorted = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  const out = new Array<number>(xs.length);
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && (sorted[j + 1] as { x: number }).x === (sorted[i] as { x: number }).x) j++;
    for (let k = i; k <= j; k++) out[(sorted[k] as { i: number }).i] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}

export function spearman(xs: readonly number[], ys: readonly number[]): number {
  const rx = ranks(xs);
  const ry = ranks(ys);
  const n = xs.length;
  if (n < 2) return 0;
  const mx = rx.reduce((s, x) => s + x, 0) / n;
  const my = ry.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (rx[i] as number) - mx;
    const dy = (ry[i] as number) - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

export function fitCalibration(pairs: readonly CalibrationPair[], selfRaws: readonly number[], minSelf = 97) {
  if (!pairs.length) throw new Error('butuh minimal satu pasangan');
  let best: { k: number; c: number; mse: number } | null = null;
  const selfMin = selfRaws.length ? Math.min(...selfRaws) : 1;
  for (let k = 3; k <= 20; k += 0.25) {
    for (let c = 0.2; c <= 0.9; c += 0.0025) {
      if (calibrated(selfMin, { k, c }) < minSelf) continue;
      let mse = 0;
      for (const p of pairs) mse += (calibrated(p.raw, { k, c }) - p.human * 10) ** 2;
      mse /= pairs.length;
      if (!best || mse < best.mse) best = { k, c, mse };
    }
  }
  if (!best) throw new Error('nggak ada k, c yang bikin A vs A >= 97');
  return {
    k: Math.round(best.k * 100) / 100,
    c: Math.round(best.c * 10000) / 10000,
    rmse: Math.sqrt(best.mse),
    spearman: spearman(
      pairs.map((p) => p.raw),
      pairs.map((p) => p.human),
    ),
  };
}
