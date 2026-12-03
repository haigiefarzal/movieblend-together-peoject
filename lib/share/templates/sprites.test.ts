import { describe, expect, it } from 'vitest';
import { POPCORN, popcornSprite, spriteRuns } from './sprites';

describe('sprite popcorn', () => {
  const grid = popcornSprite();

  it('ukuran tetap & punya garis warna dua orang', () => {
    expect(grid.length).toBe(POPCORN.height);
    expect(grid.every((row) => row.length === POPCORN.width)).toBe(true);
    const keys = new Set(grid.flat());
    for (const k of ['a', 'b', 'kernel', 'rim', 'outline']) expect(keys).toContain(k);
  });

  it('nggak ada celah gelap antara popcorn dan bibir ember', () => {
    // Baris tepat di atas bibir (8): sel di atas badan ember harus popcorn, bukan garis luar.
    for (let x = 3; x <= 16; x++) expect(grid[8]![x], `x=${x}`).not.toBe('outline');
  });

  it('runs (kotak SVG) nyusun ulang grid persis', () => {
    const rebuilt = Array.from({ length: POPCORN.height }, () => Array<string | null>(POPCORN.width).fill(null));
    for (const r of spriteRuns(grid)) for (let i = 0; i < r.w; i++) rebuilt[r.y]![r.x + i] = r.key;
    expect(rebuilt).toEqual(grid);
  });
});
