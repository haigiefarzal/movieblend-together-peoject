import { describe, expect, it } from 'vitest';
import { along, hexToRgb, LEVELS, levelAt, lightGrid, rgbToHex, type LightSpec } from './light';

const spec = (extra: Partial<LightSpec> = {}): LightSpec => ({
  width: 240,
  height: 120,
  cell: 12,
  a: { x: 60, y: 60, r: 80 },
  b: { x: 180, y: 60, r: 80 },
  stops: [hexToRgb('#ED7524'), hexToRgb('#198294')],
  background: hexToRgb('#212830'),
  ...extra,
});

describe('lampu pixel kartu share', () => {
  it('grid = ukuran kartu dibagi sel (dibulatkan ke atas), 3 kanal', () => {
    const g = lightGrid(spec({ width: 250 }));
    expect(g.cols).toBe(21);
    expect(g.rows).toBe(10);
    expect(g.rgb.length).toBe(21 * 10 * 3);
  });

  it('jauh dari dua lampu = arang polos; di pusat lampu = tingkat paling terang', () => {
    const s = spec({ a: { x: 6, y: 6, r: 60 }, b: { x: 18, y: 6, r: 60 } });
    expect(levelAt(s, 19, 9).level).toBe(0);
    expect(levelAt(s, 0, 0).level).toBe(LEVELS.length - 1);
    const g = lightGrid(s);
    const last = (g.rows * g.cols - 1) * 3;
    expect(rgbToHex([g.rgb[last]!, g.rgb[last + 1]!, g.rgb[last + 2]!])).toBe('#212830');
  });

  it('warna ikut sisi: dekat A condong ke warna A, dekat B ke warna B', () => {
    const s = spec();
    expect(levelAt(s, 4, 4).t).toBeLessThan(0.2);
    expect(levelAt(s, 15, 4).t).toBeGreaterThan(0.8);
    expect(rgbToHex(along(s.stops, 0))).toBe('#ed7524');
    expect(rgbToHex(along(s.stops, 1))).toBe('#198294');
  });

  it('dither: di pinggir cahaya tingkat yang bersebelahan muncul selang-seling, bukan garis rata', () => {
    const s = spec({ a: { x: 0, y: 60, r: 240 }, b: { x: 0, y: 60, r: 1, power: 0 } });
    const levels = new Set<number>();
    for (let col = 0; col < 20; col++) for (let row = 0; row < 10; row++) levels.add(levelAt(s, col, row).level);
    expect(levels.size).toBeGreaterThan(3);
    // Satu kolom yang sama (jarak hampir sama) boleh punya 2 tingkat karena pola Bayer.
    const column = new Set(Array.from({ length: 4 }, (_, row) => levelAt(s, 8, row + 3).level));
    expect(column.size).toBeLessThanOrEqual(2);
  });

  it('area tenang (footer logo) selalu arang, apa pun lampunya', () => {
    const s = spec({ a: { x: 120, y: 60, r: 400 }, b: { x: 120, y: 60, r: 400 }, calm: [{ y0: 96, y1: 120, fade: 0 }] });
    for (let col = 0; col < 20; col++) expect(levelAt(s, col, 9).level).toBe(0);
    expect(levelAt(s, 10, 2).level).toBeGreaterThan(0);
  });

  it('bintang pixel nerangin sel di posisinya', () => {
    const plain = lightGrid(spec());
    const starred = lightGrid(spec({ stars: [{ x: 230, y: 110 }] }));
    const i = (9 * plain.cols + 19) * 3;
    expect(starred.rgb[i]!).toBeGreaterThan(plain.rgb[i]! + 100);
  });
});
