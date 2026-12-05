/**
 * "Lampu marquee" kartu share: cahaya dua orang (warna selera A & B) yang dipecah jadi kotak pixel,
 * diposterisasi ke beberapa tingkat terang, lalu di-dither Bayer 4×4. Hasilnya gradasi ala Wrapped,
 * tapi dengan bahasa "Midnight Pixel" (docs/design-brief-v2.md).
 *
 * Fungsi di sini murni (tanpa sharp), jadi bisa dites. Encode PNG-nya di light.server.ts.
 */

export type Rgb = readonly [number, number, number];

export interface LightSource {
  /** Pusat & jari-jari dalam pixel kartu (scale 1). */
  x: number;
  y: number;
  r: number;
  /** 0..1, terang puncak sumber ini. */
  power?: number;
}

export interface LightSpec {
  width: number; // pixel kartu, scale 1
  height: number;
  cell: number; // ukuran satu "pixel" cahaya (scale 1)
  a: LightSource;
  b: LightSource;
  /** Warna dari sisi A (t=0) ke sisi B (t=1). Minimal 2. */
  stops: readonly Rgb[];
  background: Rgb;
  /** Bintang pixel (bentuk plus) di koordinat kartu, digambar di atas cahaya. */
  stars?: readonly { x: number; y: number; big?: boolean }[];
  /** Area yang wajib tenang (cahaya 0), mis. footer tempat logo. Koordinat kartu. */
  calm?: readonly { y0: number; y1: number; fade: number }[];
}

/** Tingkat opasitas cahaya setelah posterisasi. Tingkat 0 = arang polos. */
export const LEVELS = [0, 0.1, 0.2, 0.34, 0.52, 0.72, 0.9] as const;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16));

export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function rgbToHex(c: Rgb): string {
  return `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Warna di posisi t (0..1) sepanjang stops. */
export function along(stops: readonly Rgb[], t: number): Rgb {
  const first = stops[0]!;
  if (stops.length < 2) return first;
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i]!, stops[i + 1]!, x - i);
}

function falloff(s: LightSource, x: number, y: number): number {
  const d = Math.hypot(x - s.x, y - s.y) / s.r;
  if (d >= 1) return 0;
  const k = 1 - d;
  return (s.power ?? 1) * k * k * (3 - 2 * k); // smoothstep: inti lebar, pinggir lembut
}

function calmFactor(spec: LightSpec, y: number): number {
  let f = 1;
  for (const c of spec.calm ?? []) {
    if (y >= c.y0 && y <= c.y1) return 0;
    const d = y < c.y0 ? c.y0 - y : y - c.y1;
    if (c.fade > 0 && d < c.fade) f = Math.min(f, d / c.fade);
  }
  return f;
}

/** Tingkat (index LEVELS) tiap sel, sebelum diwarnai. Dipisah biar gampang dites. */
export function levelAt(spec: LightSpec, col: number, row: number): { level: number; t: number } {
  const x = (col + 0.5) * spec.cell;
  const y = (row + 0.5) * spec.cell;
  const ia = falloff(spec.a, x, y);
  const ib = falloff(spec.b, x, y);
  const sum = ia + ib;
  const t = sum > 0 ? ib / sum : 0.5;
  const energy = Math.min(1, sum) * calmFactor(spec, y);
  const top = LEVELS.length - 1;
  const raw = energy * top;
  const threshold = BAYER4[row & 3]![col & 3]!;
  const level = Math.min(top, Math.max(0, Math.floor(raw) + (raw - Math.floor(raw) > threshold ? 1 : 0)));
  return { level, t };
}

/** Grid RGB (cols × rows × 3) cahaya pixel. */
export function lightGrid(spec: LightSpec): { cols: number; rows: number; rgb: Uint8Array } {
  const cols = Math.ceil(spec.width / spec.cell);
  const rows = Math.ceil(spec.height / spec.cell);
  const rgb = new Uint8Array(cols * rows * 3);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const { level, t } = levelAt(spec, col, row);
      const c = mix(spec.background, along(spec.stops, t), LEVELS[level]!);
      rgb.set([Math.round(c[0]), Math.round(c[1]), Math.round(c[2])], (row * cols + col) * 3);
    }
  }
  const star: Rgb = [240, 239, 237];
  for (const s of spec.stars ?? []) {
    const col = Math.floor(s.x / spec.cell);
    const row = Math.floor(s.y / spec.cell);
    const arm = s.big ? 2 : 1;
    const points: [number, number][] = [[0, 0]];
    for (let k = 1; k <= arm; k++) points.push([k, 0], [-k, 0], [0, k], [0, -k]);
    for (const [dx, dy] of points) {
      const c = col + dx;
      const r = row + dy;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const i = (r * cols + c) * 3;
      // Ujung lengan bintang besar agak redup, biar kerasa berkelip.
      const alpha = s.big && Math.abs(dx) + Math.abs(dy) === 2 ? 0.55 : 0.95;
      const base: Rgb = [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!];
      const out = mix(base, star, alpha);
      rgb.set([Math.round(out[0]), Math.round(out[1]), Math.round(out[2])], i);
    }
  }
  return { cols, rows, rgb };
}
