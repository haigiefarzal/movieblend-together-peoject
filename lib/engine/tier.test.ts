import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import id from '../../messages/id.json';
import type { Relationship } from '../types';
import { normalizeScore, tierFor, tierLabelKey, type TierLabelKey } from './tier';

const modes: Relationship[] = ['bestie', 'partner', 'rival', 'family'];

describe('tierFor', () => {
  it.each([
    [100, 'cinephile'],
    [90, 'cinephile'],
    [89.6, 'cinephile'], // tampil 90%, tier ikut 90
    [89.4, 'popcorn-buddies'],
    [75, 'popcorn-buddies'],
    [74, 'movie-pals'],
    [55, 'movie-pals'],
    [54, 'wrong-theater'],
    [35, 'wrong-theater'],
    [34, 'walkout'],
    [0, 'walkout'],
    [-5, 'walkout'],
    [140, 'cinephile'],
    [Number.NaN, 'walkout'],
  ] as const)('skor %s -> %s', (score, tier) => {
    expect(tierFor(score)).toBe(tier);
  });

  it('normalizeScore membulatkan dan menjepit', () => {
    expect(normalizeScore(89.5)).toBe(90);
    expect(normalizeScore(101)).toBe(100);
    expect(normalizeScore(-1)).toBe(0);
  });
});

describe('tierLabelKey', () => {
  it('90+ dengan mode partner -> Cinephile Couple', () => {
    expect(tierLabelKey(95, 'partner')).toBe('tier.cinephileCouple');
    expect(tierLabelKey(90, 'partner')).toBe('tier.cinephileCouple');
  });

  it.each(['bestie', 'rival', 'family'] as const)('90+ dengan mode %s -> Cinephile Duo', (mode) => {
    expect(tierLabelKey(97, mode)).toBe('tier.cinephileDuo');
  });

  it('di bawah 90 mode partner tidak dapat label couple', () => {
    expect(tierLabelKey(89.4, 'partner')).toBe('tier.popcornBuddies');
    expect(tierLabelKey(60, 'partner')).toBe('tier.moviePals');
    expect(tierLabelKey(40, 'partner')).toBe('tier.wrongTheater');
    expect(tierLabelKey(10, 'partner')).toBe('tier.walkout');
  });
});

describe('messages', () => {
  const keys: TierLabelKey[] = [
    'tier.cinephileDuo',
    'tier.cinephileCouple',
    'tier.popcornBuddies',
    'tier.moviePals',
    'tier.wrongTheater',
    'tier.walkout',
  ];
  const lookup = (messages: Record<string, unknown>, key: string) =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);

  it.each(keys)('en dan id punya %s', (key) => {
    expect(typeof lookup(en, key)).toBe('string');
    expect(typeof lookup(id, key)).toBe('string');
  });

  it('label sesuai daftar resmi', () => {
    expect(en.tier).toEqual({
      cinephileDuo: 'Cinephile Duo',
      cinephileCouple: 'Cinephile Couple',
      popcornBuddies: 'Popcorn Buddies',
      moviePals: 'Movie Pals',
      wrongTheater: 'Wrong Theater',
      walkout: 'Walkout',
    });
    expect(id.tier).toEqual({
      cinephileDuo: 'Duo Sinefil',
      cinephileCouple: 'Couple Sinefil',
      popcornBuddies: 'Sobat Popcorn',
      moviePals: 'Temen Nobar',
      wrongTheater: 'Salah Studio',
      walkout: 'Bubar Jalan',
    });
  });

  it('semua mode punya label', () => {
    for (const mode of modes) expect(typeof lookup(en, `relationship.${mode}`)).toBe('string');
  });
});
