import { describe, expect, it } from 'vitest';
import { letterboxdUrl, rankTogether, togetherScore } from './together';

describe('togetherScore', () => {
  it('0.6 x terendah + 0.4 x rata-rata', () => {
    expect(togetherScore(0.9, 0.7)).toBeCloseTo(0.6 * 0.7 + 0.4 * 0.8);
  });

  it('film yang disukai berdua menang dari film yang cuma disukai satu orang', () => {
    expect(togetherScore(0.8, 0.8)).toBeGreaterThan(togetherScore(1, 0.55));
  });

  it('simetris dan dijepit ke 0..1', () => {
    expect(togetherScore(0.3, 0.9)).toBe(togetherScore(0.9, 0.3));
    expect(togetherScore(2, 2)).toBe(1);
    expect(togetherScore(-1, Number.NaN)).toBe(0);
  });
});

describe('rankTogether', () => {
  it('urut dari skor tertinggi, stabil kalau seri', () => {
    const recs = [
      { id: 'polarizing', forA: 1, forB: 0.4 },
      { id: 'both-like', forA: 0.8, forB: 0.8 },
      { id: 'tie-1', forA: 0.5, forB: 0.5 },
      { id: 'tie-2', forA: 0.5, forB: 0.5 },
    ];
    expect(rankTogether(recs).map((r) => r.id)).toEqual(['both-like', 'polarizing', 'tie-1', 'tie-2']);
  });
});

describe('letterboxdUrl', () => {
  it('pakai rute /tmdb/<id>', () => {
    expect(letterboxdUrl(916590)).toBe('https://letterboxd.com/tmdb/916590');
  });
});
