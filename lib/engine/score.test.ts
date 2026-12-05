import { describe, expect, it } from 'vitest';
import { blendTaste, randomTaste, syntheticCatalog, syntheticUser } from '@/tests/fixtures/engine';
import { ENGINE_CONFIG } from './config';
import { cosine, filmVector, tasteVector } from './features';
import { calibrated, overlapScore, pearson, ratingScore, rawScore, subScores, weightsFor } from './score';
import type { EngineProfile, FilmFeatures } from './types';

const film = (id: number, extra: Partial<FilmFeatures> = {}): FilmFeatures => ({
  tmdbId: id,
  title: `F${id}`,
  year: 2010,
  genreIds: [18],
  directorIds: [1],
  directorNames: ['D1'],
  countryCodes: ['US'],
  keywordIds: [],
  companyIds: [],
  language: 'en',
  voteCount: 1000,
  ...extra,
});
const profile = (pairs: [number, number?][]): EngineProfile => ({ watches: pairs.map(([tmdbId, rating]) => ({ tmdbId, rating })) });

describe('pearson & R', () => {
  it('pearson dasar', () => {
    expect(pearson([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearson([4, 4, 4], [1, 2, 3])).toBe(0); // variansi 0
    expect(pearson([5], [5])).toBe(0); // n < 2
  });

  it('R ditarik ke 0.5 kalau film bareng sedikit (shrinkage n/(n+10))', () => {
    const a = profile([[1, 1], [2, 3], [3, 5]]);
    const r = ratingScore(a, a);
    expect(r.n).toBe(3);
    expect(r.R).toBeCloseTo(0.5 + 0.5 * (3 / 13));
    expect(ratingScore(a, profile([[9, 4]])).R).toBe(0.5); // nggak ada irisan
  });
});

describe('O: irisan langka', () => {
  it('film langka yang ditonton bareng nilainya lebih gede dari film populer', () => {
    const catalog = new Map([
      [1, film(1, { voteCount: 30000 })],
      [2, film(2, { voteCount: 50 })],
      [3, film(3, { voteCount: 30000 })],
    ]);
    const popularShared = overlapScore(profile([[1], [2]]), profile([[1], [3]]), catalog);
    const rareShared = overlapScore(profile([[2], [1]]), profile([[2], [3]]), catalog);
    expect(rareShared).toBeGreaterThan(popularShared);
    expect(overlapScore(profile([[1]]), profile([[1]]), catalog)).toBe(1);
    expect(overlapScore(profile([]), profile([]), catalog)).toBe(0);
  });
});

describe('D: DNA selera', () => {
  it('vektor film pakai bobot fitur', () => {
    const v = filmVector(film(1, { genreIds: [27, 18], directorIds: [5], year: 1994, keywordIds: [9] }));
    expect(v.get('genre:27')).toBe(1);
    expect(v.get('director:5')).toBe(1.5);
    expect(v.get('decade:1990')).toBe(0.5);
    expect(v.get('keyword:9')).toBe(0.25);
  });

  it('suka genre yang sama = cosine tinggi, selera kebalik = rendah', () => {
    const catalog = new Map([
      [1, film(1, { genreIds: [27], directorIds: [1] })],
      [2, film(2, { genreIds: [10749], directorIds: [2] })],
    ]);
    const horrorFan = profile([[1, 5], [2, 1]]);
    const romanceFan = profile([[1, 1], [2, 5]]);
    expect(cosine(tasteVector(horrorFan, catalog), tasteVector(horrorFan, catalog))).toBeCloseTo(1);
    expect(cosine(tasteVector(horrorFan, catalog), tasteVector(romanceFan, catalog))).toBeLessThan(0);
  });
});

describe('bobot & kalibrasi', () => {
  it('V belum ada -> bobot dibagi ke R, O, D (jumlah 1)', () => {
    const w = weightsFor({ R: 0.5, O: 0.5, D: 0.5 }, 50);
    expect(w.V).toBe(0);
    expect(w.R + w.O + w.D).toBeCloseTo(1);
    expect(w.R / w.D).toBeCloseTo(0.35 / 0.3);
  });

  it('film dirating bareng < 10 -> bobot adaptif (R turun, D naik)', () => {
    const few = weightsFor({ R: 0.5, O: 0.5, D: 0.5 }, 9);
    const many = weightsFor({ R: 0.5, O: 0.5, D: 0.5 }, 10);
    expect(few.R).toBeLessThan(many.R);
    expect(few.D).toBeGreaterThan(many.D);
    expect(few.R / few.D).toBeCloseTo(0.15 / 0.45);
  });

  it('sigmoid: c = titik 50%, makin besar raw makin tinggi', () => {
    expect(calibrated(ENGINE_CONFIG.c)).toBeCloseTo(50);
    expect(calibrated(0.9)).toBeGreaterThan(calibrated(0.6));
  });
});

describe('uji waras (profil sintetis ber-seed)', () => {
  const catalog = syntheticCatalog(7);
  const score = (a: EngineProfile, b: EngineProfile) => {
    const s = subScores(a, b, catalog);
    return calibrated(rawScore(s.sub, s.coRatedCount));
  };

  it('A vs A >= 97 (berbagai ukuran profil)', () => {
    for (let i = 0; i < 20; i++) {
      const a = syntheticUser(100 + i, catalog, randomTaste(10 + i), { size: 60 + ((i * 37) % 240) });
      expect(score(a, a), `profil ${i}`).toBeGreaterThanOrEqual(97);
    }
  });

  it('dua profil acak: median 40–50, mayoritas di 35–55', () => {
    const scores = Array.from({ length: 200 }, (_, i) =>
      score(
        syntheticUser(100 + i, catalog, randomTaste(10 + i), { size: 60 + ((i * 37) % 240) }),
        syntheticUser(200 + i, catalog, randomTaste(5000 + i), { size: 60 + ((i * 53) % 240) }),
      ),
    ).sort((x, y) => x - y);
    const median = scores[100] as number;
    expect(median).toBeGreaterThanOrEqual(40);
    expect(median).toBeLessThanOrEqual(50);
    expect(scores.filter((s) => s >= 35 && s <= 55).length / scores.length).toBeGreaterThanOrEqual(0.6);
  });

  it('teman yang seleranya mirip jelas di atas pasangan acak', () => {
    const friends: number[] = [];
    const strangers: number[] = [];
    for (let i = 0; i < 30; i++) {
      const taste = randomTaste(10 + i);
      const me = syntheticUser(300 + i, catalog, taste);
      friends.push(score(me, syntheticUser(400 + i, catalog, blendTaste(taste, randomTaste(900 + i), 0.25))));
      strangers.push(score(me, syntheticUser(600 + i, catalog, randomTaste(700 + i))));
    }
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean(friends)).toBeGreaterThan(mean(strangers) + 15);
  });
});
