/**
 * Matematika isometrik Lobi (B7, Orang B tiruan/haigie). Dunia = grid tile `cols × rows`, posisi pakai satuan tile
 * (desimal boleh, buat jalan halus). Layar = piksel logis canvas (sebelum diperbesar). Proyeksi 2:1 klasik:
 * tile 32 × 16 px, satu piksel latar = satu sel avatar pixel (22 × 28), jadi skalanya nyambung sama dunia pixel lain.
 */

export const TILE_W = 32;
export const TILE_H = 16;

export interface Point {
  x: number;
  y: number;
}

export interface IsoView {
  /** Titik layar buat pojok atas tile (0, 0). */
  originX: number;
  originY: number;
}

/** Tile (x, y) → titik layar di tengah atas tile itu (titik kaki avatar). */
export function toScreen(p: Point, view: IsoView): Point {
  return {
    x: view.originX + (p.x - p.y) * (TILE_W / 2),
    y: view.originY + (p.x + p.y) * (TILE_H / 2),
  };
}

/** Titik layar → posisi tile (desimal). Kebalikan `toScreen`. */
export function toTile(s: Point, view: IsoView): Point {
  const dx = (s.x - view.originX) / (TILE_W / 2);
  const dy = (s.y - view.originY) / (TILE_H / 2);
  return { x: (dx + dy) / 2, y: (dy - dx) / 2 };
}

/** Ukuran kanvas logis yang pas buat peta `cols × rows` + ruang di atas (dinding) & bawah. */
export function viewFor(cols: number, rows: number, wallPx: number, pad = 8): { width: number; height: number; view: IsoView } {
  const width = (cols + rows) * (TILE_W / 2) + pad * 2;
  const height = (cols + rows) * (TILE_H / 2) + wallPx + pad * 2;
  return { width, height, view: { originX: rows * (TILE_W / 2) + pad, originY: wallPx + pad } };
}

/** Urutan gambar: yang lebih "depan" (x + y lebih besar) digambar belakangan. */
export const depth = (p: Point) => p.x + p.y;

export type Facing = 'n' | 'e' | 's' | 'w';

/**
 * Arah hadap dari gerakan (dx, dy) di grid. Di layar iso: +x = kanan bawah, +y = kiri bawah. Avatar pixel cuma punya
 * tampak depan, jadi yang dibedain cuma kiri/kanan: `e` (kanan bawah) & `n` (kanan atas) = asli, `w` & `s` = dibalik.
 */
export function facingOf(dx: number, dy: number, prev: Facing = 's'): Facing {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return prev;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'e' : 'w';
  return dy > 0 ? 's' : 'n';
}

/** Avatar dibalik horizontal buat arah ini? (Layar: +x ke kanan, +y ke kiri.) */
export const flipped = (f: Facing) => f === 'w' || f === 's';

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
