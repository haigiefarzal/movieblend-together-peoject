import { describe, expect, it } from 'vitest';
import { TMDB_GENRES } from '@/lib/tmdb/genres';
import { fitCell, MOTIFS, motifFor, motifForGenres, motifSprite, SPRITE_BOX, spriteRuns } from './sprites';

describe('sprite popcorn', () => {
  const grid = motifSprite('popcorn');

  it('ukuran = kotak sprite & punya garis warna dua orang', () => {
    expect(grid.length).toBe(SPRITE_BOX.height);
    expect(grid.every((row) => row.length === SPRITE_BOX.width)).toBe(true);
    const keys = new Set(grid.flat());
    for (const k of ['a', 'b', 'light', 'outline']) expect(keys).toContain(k);
  });

  it('nggak ada celah gelap antara popcorn dan bibir ember', () => {
    // Baris tepat di atas bibir (8): sel di atas badan ember harus popcorn, bukan garis luar.
    for (let x = 3; x <= 16; x++) expect(grid[8]![x], `x=${x}`).not.toBe('outline');
  });
});

describe('semua motif', () => {
  it.each(MOTIFS)('%s: persegi panjang rapi, muat di kotak, pakai warna A dan B, ada garis luar di tepi', (motif) => {
    const grid = motifSprite(motif);
    const width = grid[0]!.length;
    expect(grid.every((row) => row.length === width)).toBe(true);
    expect(width).toBeLessThanOrEqual(SPRITE_BOX.width);
    expect(grid.length).toBeLessThanOrEqual(SPRITE_BOX.height);

    const keys = new Set(grid.flat());
    // Warna selera dua orang selalu kebagian (kartu = momen blend berdua).
    expect(keys).toContain('a');
    expect(keys).toContain('b');

    // Sel berwarna nggak pernah nempel tepi grid: garis luarnya nggak kepotong.
    const edge = [...grid[0]!, ...grid[grid.length - 1]!, ...grid.map((r) => r[0]), ...grid.map((r) => r[width - 1])];
    expect(edge.every((c) => c === null || c === 'outline')).toBe(true);
  });

  it.each(MOTIFS)('%s: runs (kotak SVG) nyusun ulang grid persis', (motif) => {
    const grid = motifSprite(motif);
    const rebuilt = grid.map((row) => row.map(() => null as string | null));
    for (const r of spriteRuns(grid)) for (let i = 0; i < r.w; i++) rebuilt[r.y]![r.x + i] = r.key;
    expect(rebuilt).toEqual(grid);
  });

  it('dilebarin ngisi kotak yang sama dengan popcorn, sel tetap bulat', () => {
    const box = { width: SPRITE_BOX.width * 14, height: SPRITE_BOX.height * 14 };
    expect(fitCell(motifSprite('popcorn'), box)).toBe(14);
    for (const m of MOTIFS) {
      const grid = motifSprite(m);
      const cell = fitCell(grid, box);
      expect(Number.isInteger(cell)).toBe(true);
      expect(grid[0]!.length * cell).toBeLessThanOrEqual(box.width);
      expect(grid.length * cell).toBeLessThanOrEqual(box.height);
      // Nggak kekecilan: minimal ngisi 75% sisi yang paling mepet.
      expect(Math.max((grid[0]!.length * cell) / box.width, (grid.length * cell) / box.height)).toBeGreaterThanOrEqual(0.75);
    }
  });
});

describe('milih motif', () => {
  it('semua genre TMDB punya motif', () => {
    for (const slug of Object.values(TMDB_GENRES)) expect(motifForGenres([slug]), slug).not.toBeNull();
  });

  it('genre paling khas menang', () => {
    expect(motifForGenres(['comedy', 'horror'])).toBe('ghost');
    expect(motifForGenres(['action', 'scienceFiction'])).toBe('ufo');
    expect(motifForGenres(['drama', 'romance'])).toBe('heart');
    expect(motifForGenres(['drama'])).toBe('rain');
    expect(motifForGenres([])).toBeNull();
  });

  it('film #1 -> genre bareng -> persona -> popcorn', () => {
    expect(motifFor({ filmGenres: ['western'], sharedGenre: 'horror', personas: ['ghibliGuardian'] })).toBe('cactus');
    expect(motifFor({ filmGenres: [], sharedGenre: 'music', personas: ['ghibliGuardian'] })).toBe('note');
    expect(motifFor({ sharedGenre: 'notAGenre', personas: ['eclectic', 'horrorGremlin'] })).toBe('ghost');
    expect(motifFor({ personas: ['a24Devotee', 'eclectic', 'eclectic'] })).toBe('camera');
    expect(motifFor({ personas: ['eclectic', 'eclectic', 'eclectic'] })).toBe('popcorn');
  });
});
