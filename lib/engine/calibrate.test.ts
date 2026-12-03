import { describe, expect, it } from 'vitest';
import { fitCalibration, spearman } from './calibrate';
import { calibrated } from './score';

describe('kalibrasi', () => {
  it('spearman: urutan sama = 1, kebalik = -1, seri ditangani', () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
    expect(spearman([1, 1, 2], [1, 1, 2])).toBeCloseTo(1);
  });

  it('nemuin balik k, c dari data yang dibikin pakai k=10, c=0.55', () => {
    const raws = [0.35, 0.42, 0.5, 0.55, 0.6, 0.66, 0.72, 0.8];
    const pairs = raws.map((raw) => ({ raw, human: calibrated(raw, { k: 10, c: 0.55 }) / 10 }));
    const fit = fitCalibration(pairs, [0.98, 0.97]);
    expect(fit.k).toBeCloseTo(10, 0);
    expect(fit.c).toBeCloseTo(0.55, 2);
    expect(fit.rmse).toBeLessThan(1);
    expect(fit.spearman).toBeCloseTo(1);
  });

  it('syarat A vs A >= 97 selalu dipenuhi', () => {
    const fit = fitCalibration([{ raw: 0.6, human: 9 }, { raw: 0.5, human: 8 }], [0.9]);
    expect(calibrated(0.9, fit)).toBeGreaterThanOrEqual(97);
  });
});
