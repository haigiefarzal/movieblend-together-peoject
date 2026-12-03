import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import type { StoredBlend } from '@/lib/blend/types';
import { EMPTY_SHELVES } from '@/tests/fixtures/blend-repo';
import type { Rec } from '@/lib/types';
import { shareCardData } from './data';
import { isShareFormat, SHARE_FORMATS } from './formats';

const blend = (extra: Partial<StoredBlend> = {}): StoredBlend => ({
  id: 'b1',
  inviterId: 'a',
  inviteeId: 'b',
  expiresAt: '2026-12-10T00:00:00Z',
  inviterRelationship: 'partner',
  inviteeRelationship: 'partner',
  relationship: 'partner',
  status: 'accepted',
  share: { public: true, hideRatings: true, hideUsernames: false },
  shareChoices: { a: { public: true, hideRatings: true, hideUsernames: false }, b: { public: true, hideRatings: true, hideUsernames: false } },
  result: {
    score: 89.6,
    confidence: 'high',
    sub: { R: 0.8, O: 0.3, D: 0.9 },
    relationship: 'partner',
    reasons: {
      match: { key: 'reason.match.bothLoved', params: { title: 'Past Lives' } },
      differ: { key: 'reason.differ.biggestFight', params: { title: 'Cats', ratingA: 5, ratingB: 0.5 } },
      fun: { key: 'reason.fun.telepathy', params: { title: 'Perfect Days' } },
    },
    personas: { a: 'ghibliGuardian', b: 'ghibliGuardian', duo: 'same' },
  },
  ...extra,
});
const rec = (posterPath: string): Rec => ({ film: { tmdbId: 1, title: 'x', year: 2020, posterPath }, synopsis: '', forA: 1, forB: 1, together: 1, why: { key: 'safePick' }, letterboxdUrl: '', byRegion: [] });

describe('data kartu share', () => {
  const base = { shelves: EMPTY_SHELVES, usernames: { a: 'ayu', b: 'budi' }, format: 'story' as const, scale: 1, locale: 'en', messages: en };

  it('skor dibulatkan & tier dari skor yang sama (89.6 -> 90 -> tier.cinephileCouple)', () => {
    const d = shareCardData({ ...base, blend: blend() })!;
    expect(d.score).toBe(90);
    expect(d.tierLabel).toBe(en.tier.cinephileCouple);
    expect(d.relationshipLabel).toBe('Partner');
    expect(d.duoPersona).toBe('Double Ghibli Guardian');
    expect(d.funLine).toBe('You watched Perfect Days in the same week without planning it');
  });

  it('nggak pernah bawa rating detail (alasan "berantem" berisi bintang nggak dipakai)', () => {
    const d = shareCardData({ ...base, blend: blend() })!;
    expect(JSON.stringify(d)).not.toContain('Cats');
    expect(JSON.stringify(d)).not.toMatch(/ratingA|0\.5/);
  });

  it('hideUsernames -> nama nggak ikut', () => {
    const d = shareCardData({ ...base, blend: blend({ share: { public: true, hideRatings: true, hideUsernames: true } }) })!;
    expect(d.names).toEqual({ a: null, b: null });
  });

  it('bahasa Indonesia + warna default gradasi logo + poster maks 3 dari Tonton Bareng', () => {
    const shelves = { ...EMPTY_SHELVES, watchTogether: ['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg', 'https://evil/x.jpg'].map(rec) };
    const d = shareCardData({ ...base, blend: blend(), shelves, locale: 'id', messages: id })!;
    expect(d.tierLabel).toBe(id.tier.cinephileCouple);
    expect(d.colors).toEqual({ a: '#ED7524', b: '#198294' });
    expect(d.posters).toEqual(['https://image.tmdb.org/t/p/w342/a.jpg', 'https://image.tmdb.org/t/p/w342/b.jpg', 'https://image.tmdb.org/t/p/w342/c.jpg']);
  });

  it('judul rak, kredit poster & domain dari messages / NEXT_PUBLIC_SITE_URL; localhost nggak ditulis', () => {
    const d = shareCardData({ ...base, blend: blend(), siteUrl: 'https://www.movieblend.app/' })!;
    expect(d.shelfLabel).toBe(en.shelf.watchTogether);
    expect(d.posterCredit).toBe(en.share.posterCredit);
    expect(d.siteHost).toBe('movieblend.app');
    expect(shareCardData({ ...base, blend: blend(), locale: 'id', messages: id })!.shelfLabel).toBe(id.shelf.watchTogether);
    expect(shareCardData({ ...base, blend: blend(), siteUrl: 'http://localhost:3000' })!.siteHost).toBeNull();
    expect(shareCardData({ ...base, blend: blend() })!.siteHost).toBeNull();
  });

  it('warna selera dipakai kalau hex valid; selain itu gradasi logo per sisi', () => {
    const d = shareCardData({ ...base, blend: blend(), signatureColors: { a: '#E2557B', b: 'red; background:url(x)' } })!;
    expect(d.colors).toEqual({ a: '#E2557B', b: '#198294' });
  });

  it('sprite ikut genre film yang posternya paling depan; poster nggak valid dilewati', () => {
    const withGenres = (posterPath: string, genreIds?: number[]): Rec => ({ ...rec(posterPath), genreIds });
    const shelves = { ...EMPTY_SHELVES, watchTogether: [withGenres('https://evil/x.jpg', [27]), withGenres('/a.jpg', [35, 878]), withGenres('/b.jpg', [27])] };
    expect(shareCardData({ ...base, blend: blend(), shelves })!.motif).toBe('ufo'); // komedi + sci-fi -> sci-fi menang
  });

  it('cache rak lama (tanpa genreIds) / rak kosong -> genre bareng di alasan skor -> persona -> popcorn', () => {
    const shelves = { ...EMPTY_SHELVES, watchTogether: [rec('/a.jpg')] };
    const shared = blend();
    shared.result!.reasons.match = { key: 'reason.match.sharedGenre', params: { genre: 'western' } };
    expect(shareCardData({ ...base, blend: shared, shelves })!.motif).toBe('cactus');
    expect(shareCardData({ ...base, blend: blend(), shelves })!.motif).toBe('wand'); // ghibliGuardian
    const plain = blend();
    plain.result!.personas = { a: 'eclectic', b: 'eclectic', duo: 'eclectic' };
    expect(shareCardData({ ...base, blend: plain, shelves: null })!.motif).toBe('popcorn');
  });

  it('blend belum jadi -> null; format dikenali', () => {
    expect(shareCardData({ ...base, blend: blend({ result: null }) })).toBeNull();
    expect(isShareFormat('story')).toBe(true);
    expect(isShareFormat('__proto__')).toBe(false);
    expect(SHARE_FORMATS.og).toEqual({ width: 1200, height: 630 });
  });
});
