import { describe, expect, it } from 'vitest';
import { estimateMatch } from '@/lib/lobby/server/estimate';

const none = new Map<number, number | null>();

describe('perkiraan cocok di kartu Lobi', () => {
  it('tanpa top 4: cuma persona sama (bukan eclectic) yang dapat angka', () => {
    expect(estimateMatch({ viewerPersona: 'horrorGremlin', targetPersona: 'horrorGremlin', top4: [], viewerRatings: none })).toBe(60);
    expect(estimateMatch({ viewerPersona: 'eclectic', targetPersona: 'eclectic', top4: [], viewerRatings: none })).toBeUndefined();
    expect(estimateMatch({ viewerPersona: null, targetPersona: 'a24Devotee', top4: [], viewerRatings: none })).toBeUndefined();
  });

  it('top 4 yang gua suka naikin, yang gua benci nurunin; selalu kelipatan 5 di 10..90', () => {
    const loved = estimateMatch({ viewerPersona: 'a24Devotee', targetPersona: 'a24Devotee', top4: [1, 2, 3, 4], viewerRatings: new Map([[1, 5], [2, 4.5], [3, 4], [4, 5]]) });
    const hated = estimateMatch({ viewerPersona: 'eclectic', targetPersona: 'a24Devotee', top4: [1, 2, 3, 4], viewerRatings: new Map([[1, 1], [2, 0.5], [3, 2], [4, 1]]) });
    const unseen = estimateMatch({ viewerPersona: 'eclectic', targetPersona: 'a24Devotee', top4: [1, 2, 3, 4], viewerRatings: none });
    expect(loved).toBe(90);
    expect(hated).toBe(20);
    expect(unseen).toBe(45);
    for (const n of [loved, hated, unseen]) expect((n ?? 0) % 5).toBe(0);
  });

  it('udah nonton tanpa rating dihitung tipis', () => {
    expect(estimateMatch({ viewerPersona: null, targetPersona: 'eclectic', top4: [7], viewerRatings: new Map([[7, null]]) })).toBe(50);
  });
});
