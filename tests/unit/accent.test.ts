import { describe, expect, it } from 'vitest';
import { accentStyle, BLEND_GRADIENT, safeHex } from '@/components/ui/accent';

describe('safeHex', () => {
  it('terima hex 3 & 6 digit', () => {
    expect(safeHex('#fff')).toBe('#fff');
    expect(safeHex('#ED7524')).toBe('#ED7524');
  });

  it('tolak apa pun yang bisa nyuntik CSS', () => {
    expect(safeHex('red')).toBeUndefined();
    expect(safeHex('#fff;background:url(x)')).toBeUndefined();
    expect(safeHex('var(--x)')).toBeUndefined();
    expect(safeHex(undefined)).toBeUndefined();
  });
});

describe('accentStyle', () => {
  it('tanpa warna = kosong (pakai gradasi logo dari :root)', () => {
    expect(accentStyle()).toEqual({});
    expect(accentStyle('nope', null)).toEqual({});
  });

  it('pasang warna A/B dan deklarasi ulang gradasi di elemen yang sama', () => {
    const s = accentStyle('#E8C35A', '#5B7CFA') as Record<string, string>;
    expect(s['--mb-a']).toBe('#E8C35A');
    expect(s['--mb-b']).toBe('#5B7CFA');
    expect(s['--mb-blend']).toBe(BLEND_GRADIENT);
    expect(s['--mb-mid-1']).toContain('color-mix');
  });

  it('satu warna aja tetap jalan (B pakai default)', () => {
    const s = accentStyle('#E8C35A') as Record<string, string>;
    expect(s['--mb-a']).toBe('#E8C35A');
    expect(s['--mb-b']).toBeUndefined();
  });
});
