import { describe, expect, it } from 'vitest';
import { hexToRgb, NONE, pickEnumValue, safeMoment, SOCKETS } from '@/components/character/rive-contract';

describe('pickEnumValue', () => {
  const values = ['none', 'bob', 'curly'];

  it('nilai yang diminta ada → dipakai', () => {
    expect(pickEnumValue(values, 'curly')).toBe('curly');
  });

  it('nggak ada → fallback, lalu nilai pertama', () => {
    expect(pickEnumValue(values, 'mohawk', 'bob')).toBe('bob');
    expect(pickEnumValue(values, 'mohawk', 'nope')).toBe('none');
    expect(pickEnumValue(values)).toBe('none');
  });

  it('enum kosong / belum kebaca → undefined (jangan set apa-apa)', () => {
    expect(pickEnumValue([], 'bob')).toBeUndefined();
  });
});

describe('hexToRgb', () => {
  it('hex 6 & 3 digit', () => {
    expect(hexToRgb('#ED7524')).toEqual([237, 117, 36]);
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
  });

  it('selain hex ditolak', () => {
    expect(hexToRgb('orange')).toBeNull();
    expect(hexToRgb('#12345')).toBeNull();
    expect(hexToRgb(undefined)).toBeNull();
  });
});

describe('safeMoment', () => {
  it('cheek-kiss cuma kalau dua-duanya partner (docs/moments.md)', () => {
    expect(safeMoment('cheek-kiss', true)).toBe('cheek-kiss');
    expect(safeMoment('cheek-kiss', false)).toBe('hug');
  });

  it('momen lain nggak diubah', () => {
    expect(safeMoment('popcorn-fight', false)).toBe('popcorn-fight');
  });
});

describe('kontrak soket', () => {
  it('soket sama persis dengan Socket di lib/types.ts dan ada nilai kosong', () => {
    expect([...SOCKETS].sort()).toEqual(['aura', 'back', 'face', 'feet', 'handL', 'handR', 'head']);
    expect(NONE).toBe('none');
  });
});
