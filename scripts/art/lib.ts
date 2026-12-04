/**
 * Alat gambar pixel buat aset Midnight Pixel (Orang B tiruan, haigie). Semua aset dibikin dari kode ini (deterministik,
 * seed tetap), jadi bisa diulang `pnpm art:build` dan direvisi lewat diff. Desain original.
 */
import sharp from 'sharp';

export type Hex = string;

export const C = {
  ink: '#11151a',
  deep: '#161b21',
  bg: '#212830',
  surface: '#2a323d',
  surface2: '#343e4a',
  line: '#3e4957',
  ivory: '#F0EFED',
  gray: '#B7BBC2',
  subtle: '#8A9099',
  orange: '#ED7524',
  red: '#E9462E',
  magenta: '#A12A7B',
  purple: '#663698',
  blue: '#2C5C8B',
  teal: '#198294',
  gold: '#E9B949',
  goldDark: '#B8862D',
  skin: '#C68863',
  skin2: '#8d5a3b',
} as const;

export const LOGO = [C.orange, C.red, C.magenta, C.purple, C.blue, C.teal] as const;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** true kalau piksel (x, y) kebagian warna kedua di campuran t (0..1), pola Bayer 4×4. */
export function dither(x: number, y: number, t: number): boolean {
  return t > (BAYER4[y & 3]![x & 3]! + 0.5) / 16;
}

export function rgb(hex: Hex): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: Hex, b: Hex, t: number): Hex {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** Warna di sepanjang deretan stop (0..1). */
export function along(stops: readonly Hex[], t: number): Hex {
  const u = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
  const i = Math.floor(u);
  return mix(stops[i]!, stops[i + 1] ?? stops[i]!, u - i);
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Pix {
  readonly data: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
    fill?: Hex,
  ) {
    this.data = new Uint8Array(w * h * 4);
    if (fill) this.rect(0, 0, w, h, fill);
  }

  set(x: number, y: number, hex: Hex, alpha = 255) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b] = rgb(hex);
    const i = (y * this.w + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = alpha;
  }

  get(x: number, y: number): Hex | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = (y * this.w + x) * 4;
    if (this.data[i + 3] === 0) return null;
    return `#${[0, 1, 2].map((o) => this.data[i + o]!.toString(16).padStart(2, '0')).join('')}`;
  }

  clear(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[(y * this.w + x) * 4 + 3] = 0;
  }

  rect(x: number, y: number, w: number, h: number, hex: Hex) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, hex);
  }

  /** Isi kotak dengan campuran dua warna (dither), t boleh fungsi posisi. */
  ditherRect(x: number, y: number, w: number, h: number, a: Hex, b: Hex, t: number | ((i: number, j: number) => number)) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const tt = typeof t === 'number' ? t : t(i, j);
        this.set(i, j, dither(i, j, tt) ? b : a);
      }
  }

  /** Lingkaran penuh. */
  disc(cx: number, cy: number, r: number, hex: Hex) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) this.set(x, y, hex);
      }
  }

  /** Cahaya: campur ke warna `hex` makin dekat pusat, dibulatkan ke `levels` tingkat lalu di-dither. */
  glow(cx: number, cy: number, rx: number, ry: number, hex: Hex, strength = 0.6, levels = 4) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const base = this.get(x, y);
        if (!base) continue;
        const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
        if (d >= 1) continue;
        const t = (1 - d) ** 1.6 * strength * levels;
        const lo = Math.floor(t);
        const level = dither(x, y, t - lo) ? lo + 1 : lo;
        if (level > 0) this.set(x, y, mix(base, hex, Math.min(1, level / levels)));
      }
  }

  line(x0: number, y0: number, x1: number, y1: number, hex: Hex) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, hex);
  }

  /** Gambar ASCII (huruf → warna). Titik = lewati. */
  art(x0: number, y0: number, rows: string[], ink: Record<string, Hex>) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && ink[ch] && this.set(x0 + i, y0 + j, ink[ch]!)));
  }

  /** Garis luar di sekeliling piksel berisi (buat sprite di atas transparan). */
  outline(hex: Hex) {
    const filled = (x: number, y: number) => this.get(x, y) !== null;
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) add.push([x, y]);
    for (const [x, y] of add) this.set(x, y, hex);
  }

  clone(): Pix {
    const p = new Pix(this.w, this.h);
    p.data.set(this.data);
    return p;
  }

  sharp() {
    return sharp(Buffer.from(this.data), { raw: { width: this.w, height: this.h, channels: 4 } });
  }

  async png(file: string) {
    await this.sharp().png({ palette: true, compressionLevel: 9, effort: 10 }).toFile(file);
  }

  async webp(file: string) {
    await this.sharp().webp({ lossless: true, effort: 6 }).toFile(file);
  }
}

/** Gabung frame jadi WebP animasi (transparan, loop terus). */
export async function animatedWebp(frames: Pix[], delayMs: number | number[], file: string) {
  const pngs = await Promise.all(frames.map((f) => f.sharp().png().toBuffer()));
  const delay = Array.isArray(delayMs) ? delayMs : frames.map(() => delayMs);
  await sharp(pngs, { join: { animated: true } }).webp({ loop: 0, delay, lossless: true, effort: 6 }).toFile(file);
}
