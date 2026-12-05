import { describe, expect, it } from 'vitest';
import { PAIR_CATALOG, PAIRS } from '@/tests/fixtures/engine-pairs';
import { agreeRelationship, computeBlend, confidenceFor } from './blend';
import { computePersonas, personaOf, STUDIO } from './persona';
import { computeReasons, isoWeek, sameIsoWeek } from './reasons';
import { tierLabelKey } from './tier';
import type { EngineProfile, FilmFeatures } from './types';

const film = (id: number, extra: Partial<FilmFeatures> = {}): FilmFeatures => ({
  tmdbId: id,
  title: `TMDB ${id}`,
  year: 2015,
  genreIds: [18],
  directorIds: [id],
  directorNames: [`Director ${id}`],
  countryCodes: ['US'],
  keywordIds: [],
  companyIds: [],
  language: 'en',
  voteCount: 10000,
  ...extra,
});

describe('snapshot 3 pasangan contoh', () => {
  const round = (n: number) => Math.round(n * 1000) / 1000;
  for (const [name, pair] of Object.entries(PAIRS)) {
    it(name, () => {
      const r = computeBlend(pair.a, pair.b, PAIR_CATALOG, 'bestie');
      expect({
        score: Math.round(r.score),
        tier: r.tier,
        confidence: r.confidence,
        sub: { R: round(r.sub.R), O: round(r.sub.O), D: round(r.sub.D) },
        reasons: r.reasons,
        personas: r.personas,
      }).toMatchSnapshot();
    });
  }

  it('urutan masuk akal: kembar > teman > orang asing', () => {
    const s = (k: keyof typeof PAIRS) => computeBlend(PAIRS[k].a, PAIRS[k].b, PAIR_CATALOG, 'bestie').score;
    expect(s('twins')).toBeGreaterThan(s('friends'));
    expect(s('friends')).toBeGreaterThan(s('strangers'));
  });

  it('tier dari skor yang sama dengan yang ditampilkan; label lewat tierLabelKey', () => {
    const r = computeBlend(PAIRS.twins.a, PAIRS.twins.a, PAIR_CATALOG, 'partner');
    expect(r.score).toBeGreaterThanOrEqual(97);
    expect(r.tier).toBe('cinephile');
    expect(tierLabelKey(r.score, r.relationship)).toBe('tier.cinephileCouple');
  });
});

describe('relationship & keyakinan', () => {
  it('pilihan beda -> bestie', () => {
    expect(agreeRelationship('partner', 'partner')).toBe('partner');
    expect(agreeRelationship('partner', 'rival')).toBe('bestie');
  });

  it('keyakinan ikut jumlah film yang dirating berdua', () => {
    const p = (n: number, source: 'zip' | 'rss' = 'rss'): EngineProfile => ({ watches: Array.from({ length: n }, (_, i) => ({ tmdbId: i })), source });
    expect(confidenceFor(p(5), p(5), 30)).toBe('high');
    expect(confidenceFor(p(5, 'zip'), p(5, 'zip'), 15)).toBe('high');
    expect(confidenceFor(p(5), p(5), 12)).toBe('medium');
    expect(confidenceFor(p(50), p(45), 2)).toBe('medium');
    expect(confidenceFor(p(10), p(10), 2)).toBe('low');
  });
});

describe('alasan', () => {
  const catalog = new Map([
    [1, film(1, { voteCount: 120 })],
    [2, film(2, { genreIds: [27] })],
    [3, film(3)],
  ]);

  it('cocok: film yang dua-duanya kasih >= 4.5, pakai judul Letterboxd', () => {
    const a: EngineProfile = { watches: [{ tmdbId: 1, rating: 5, title: 'Past Lives' }, { tmdbId: 2, rating: 5 }] };
    const b: EngineProfile = { watches: [{ tmdbId: 1, rating: 4.5 }, { tmdbId: 2, rating: 1 }] };
    const r = computeReasons(a, b, catalog);
    expect(r.match).toEqual({ key: 'reason.match.bothLoved', params: { title: 'Past Lives' } });
    expect(r.differ).toEqual({ key: 'reason.differ.biggestFight', params: { title: 'TMDB 2', ratingA: 5, ratingB: 1 } });
    expect(r.fun).toEqual({ key: 'reason.fun.rareOverlap', params: { title: 'Past Lives', votes: 120 } });
  });

  it('telepati: film yang ditonton di minggu ISO yang sama', () => {
    const a: EngineProfile = { watches: [{ tmdbId: 3, rating: 4, watchedOn: '2025-02-24' }] };
    const b: EngineProfile = { watches: [{ tmdbId: 3, rating: 4, watchedOn: '2025-03-02' }] };
    expect(computeReasons(a, b, catalog).fun).toEqual({ key: 'reason.fun.telepathy', params: { title: 'TMDB 3' } });
  });

  it('nggak ada irisan -> tetap ada 3 alasan', () => {
    const r = computeReasons({ watches: [{ tmdbId: 1, rating: 4 }] }, { watches: [{ tmdbId: 2, rating: 4 }] }, catalog);
    expect(r.match.key).toMatch(/^reason\.match\./);
    expect(r.differ.key).toMatch(/^reason\.differ\./);
    expect(r.fun).toEqual({ key: 'reason.fun.sharedCount', params: { count: 0 } });
  });

  it('minggu ISO: Senin–Minggu', () => {
    expect(isoWeek('2025-02-24')).toBe('2025-W09');
    expect(isoWeek('2025-03-02')).toBe('2025-W09');
    expect(isoWeek('2025-03-03')).toBe('2025-W10');
    expect(isoWeek('2026-01-01')).toBe('2026-W01');
    expect(isoWeek('2024-12-30')).toBe('2025-W01');
    expect(sameIsoWeek('2025-03-02', '2025-03-03')).toBe(false);
    expect(sameIsoWeek(undefined, '2025-03-03')).toBe(false);
  });
});

describe('persona', () => {
  const ghibli = Array.from({ length: 5 }, (_, i) => film(100 + i, { companyIds: [STUDIO.ghibli], genreIds: [16] }));
  const horror = Array.from({ length: 4 }, (_, i) => film(200 + i, { genreIds: [27] }));
  const foreign = Array.from({ length: 4 }, (_, i) => film(300 + i, { language: 'ko', voteCount: 900 }));
  const catalog = new Map([...ghibli, ...horror, ...foreign].map((f) => [f.tmdbId, f]));
  const watch = (films: FilmFeatures[]): EngineProfile => ({ watches: films.map((f) => ({ tmdbId: f.tmdbId, rating: 4 })) });

  it('Ghibli > A24 > Horor > eclectic', () => {
    expect(personaOf(watch(ghibli), catalog)).toBe('ghibliGuardian');
    expect(personaOf(watch(horror), catalog)).toBe('horrorGremlin');
    expect(personaOf(watch(foreign), catalog)).toBe('eclectic');
    expect(personaOf({ watches: [] }, catalog)).toBe('eclectic');
  });

  it('duo: festival kalau dua-duanya banyak film non-Inggris yang jarang ditonton; same kalau persona sama', () => {
    expect(computePersonas(watch(foreign), watch(foreign), catalog).duo).toBe('festivalDuo');
    expect(computePersonas(watch(horror), watch(horror), catalog)).toEqual({ a: 'horrorGremlin', b: 'horrorGremlin', duo: 'same' });
    expect(computePersonas(watch(ghibli), watch(horror), catalog).duo).toBe('eclectic');
  });
});

describe('messages: semua key alasan, persona, genre ada di en dan id', () => {
  it('lengkap', async () => {
    const { TMDB_GENRES } = await import('@/lib/tmdb/genres');
    const en = (await import('@/messages/en.json')).default as Record<string, unknown>;
    const id = (await import('@/messages/id.json')).default as Record<string, unknown>;
    const keys = [
      ...['bothLoved', 'sharedDirector', 'sharedGenre'].map((k) => `reason.match.${k}`),
      ...['biggestFight', 'genreSplit', 'fewShared'].map((k) => `reason.differ.${k}`),
      ...['telepathy', 'rareOverlap', 'sharedCount'].map((k) => `reason.fun.${k}`),
      ...['a24Devotee', 'ghibliGuardian', 'horrorGremlin', 'eclectic'].map((k) => `persona.${k}`),
      ...['festivalDuo', 'same', 'eclectic'].map((k) => `duoPersona.${k}`),
      ...Object.values(TMDB_GENRES).map((g) => `genre.${g}`),
    ];
    const get = (m: Record<string, unknown>, k: string) => k.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown>)?.[p], m);
    for (const k of keys) {
      expect(typeof get(en, k), `en ${k}`).toBe('string');
      expect(typeof get(id, k), `id ${k}`).toBe('string');
    }
  });
});
