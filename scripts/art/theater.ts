/**
 * "Malam Nonton": adegan hero landing (Orang B tiruan, haigie). Dua kru MovieBlend dilihat dari belakang, duduk di kursi
 * beludru, gandengan tangan, nonton sunset gradasi logo di layar besar. Desain original (bukan adegan film mana pun):
 * kursi bioskop, tirai, plafon bintang, lampu untai, sorot proyektor, popcorn & soda warna A/B, hati kecil yang naik.
 *
 * 384 × 216 (16:9). Komposisi aman buat crop HP: layar + pasangan ada di x 96..288 (tengah). Pasangan sedikit ke kanan
 * biar panel kaca landing (kiri bawah) nggak nutupin mereka di desktop.
 * Animasi 8 frame: bintang & lampu kelap-kelip, debu di sorot proyektor, kilau laut, hati naik. Frame 0 = versi diam.
 */
import { C, LOGO, Pix, along, dither, mix, rng, type Hex } from './lib';

export const W = 384;
export const H = 216;
export const FRAMES = 8;
export const FRAME_MS = 170;

// ---------------------------------------------------------------------------
// Palet adegan (semua turunan warna brand di docs/brand.md)
// ---------------------------------------------------------------------------
const P = {
  ceilTop: '#0e1116',
  ceil: C.ink,
  wall: '#171c23',
  wallPanel: '#1c222a',
  wallLine: '#12161c',
  velvetHi: mix(C.magenta, '#f6c0d8', 0.22),
  velvet: C.magenta,
  velvetMid: mix(C.magenta, C.purple, 0.45),
  velvetShadow: mix(C.purple, C.ink, 0.35),
  velvetDeep: mix(C.purple, C.ink, 0.62),
  seat: mix(C.magenta, C.ink, 0.5),
  seatHi: mix(C.magenta, C.ink, 0.28),
  seatLo: mix(C.magenta, C.ink, 0.68),
  seatEdge: mix(C.magenta, '#ffb4a0', 0.35),
  floor: '#0f1318',
  gold: C.gold,
  goldDark: C.goldDark,
  goldLight: mix(C.gold, C.ivory, 0.45),
  /** Cahaya layar yang jatuh ke tepi rambut/baju (sunset: hangat). */
  rim: '#f6b089',
  rimPink: '#f08aa8',
  wire: '#0b0e12',
} as const;

// ---------------------------------------------------------------------------
// Mask: bentuk dulu, warnai belakangan (biar bisa kasih bayangan + rim light per bentuk)
// ---------------------------------------------------------------------------
class Mask {
  readonly d: Uint8Array;
  constructor(
    readonly w = W,
    readonly h = H,
  ) {
    this.d = new Uint8Array(w * h);
  }
  has(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] === 1;
  }
  set(x: number, y: number, on = true) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = on ? 1 : 0;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, on = true) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, on);
      }
    return this;
  }
  rect(x: number, y: number, w: number, h: number, on = true) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, on);
    return this;
  }
  /** Polygon (scanline, ganjil-genap). */
  poly(pts: [number, number][], on = true) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]!;
        const [x1, y1] = pts[(i + 1) % pts.length]!;
        if (y0 <= yc !== y1 <= yc) xs.push(x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]! - 0.5); x <= Math.floor(xs[k + 1]! - 0.5); x++) this.set(x, y, on);
    }
    return this;
  }
  /** Garis tebal (lengan, sedotan). */
  stroke(x0: number, y0: number, x1: number, y1: number, r: number, on = true) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
    for (let i = 0; i <= n; i++) this.ellipse(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, r, on);
    return this;
  }
  each(fn: (x: number, y: number) => void) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) fn(x, y);
  }
  /** Batas atas/bawah bentuk (buat gradasi vertikal). */
  bounds() {
    let y0 = this.h;
    let y1 = 0;
    let x0 = this.w;
    let x1 = 0;
    this.each((x, y) => {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    });
    return { x0, x1, y0, y1 };
  }
}

/** Warnai mask: `tone(x, y, t)` dengan t = posisi vertikal 0 (atas) .. 1 (bawah). */
function paint(p: Pix, m: Mask, tone: (x: number, y: number, t: number) => Hex) {
  const b = m.bounds();
  const span = Math.max(1, b.y1 - b.y0);
  m.each((x, y) => p.set(x, y, tone(x, y, (y - b.y0) / span)));
}

/** 3 tingkat (gelap → dasar → terang) dengan dither di perbatasan; t 0..1 = terang..gelap. */
function ramp(x: number, y: number, t: number, hi: Hex, base: Hex, lo: Hex): Hex {
  const u = Math.min(0.999, Math.max(0, t)) * 2;
  if (u < 1) return dither(x, y, u) ? base : hi;
  return dither(x, y, u - 1) ? lo : base;
}

/**
 * Rim light dari layar: piksel tepi yang tetangga atas/sampingnya kosong. `top` = tebal tepi atas (piksel).
 * Sisi kiri/kanan cuma di `sideTo` bagian atas bentuk (bagian bawah ketutup bayangan).
 */
function rim(p: Pix, m: Mask, color: Hex, opts: { top?: number; side?: boolean; sideTo?: number; strength?: number } = {}) {
  const { top = 1, side = true, sideTo = 0.6, strength = 1 } = opts;
  const b = m.bounds();
  const span = Math.max(1, b.y1 - b.y0);
  m.each((x, y) => {
    const base = p.get(x, y);
    if (!base) return;
    let hit = 0;
    for (let k = 1; k <= top; k++) if (!m.has(x, y - k)) hit = Math.max(hit, 1 - (k - 1) / top);
    if (side && (y - b.y0) / span < sideTo && (!m.has(x - 1, y) || !m.has(x + 1, y))) hit = Math.max(hit, 0.75);
    if (hit > 0) p.set(x, y, mix(base, color, Math.min(1, hit * strength * (dither(x, y, 0.5) ? 0.9 : 0.75))));
  });
}

/** Tambah cahaya ke piksel yang udah ada (dibulatkan ke tingkat, di-dither). */
function light(p: Pix, x: number, y: number, hex: Hex, amount: number, levels = 4) {
  const base = p.get(x, y);
  if (!base || amount <= 0) return;
  const t = Math.min(1, amount) * levels;
  const lo = Math.floor(t);
  const lvl = dither(x, y, t - lo) ? lo + 1 : lo;
  if (lvl > 0) p.set(x, y, mix(base, hex, lvl / levels));
}

// ---------------------------------------------------------------------------
// Geometri utama
// ---------------------------------------------------------------------------
const SCREEN = { x: 104, y: 34, w: 176, h: 92 };
const HORIZON = SCREEN.y + 56;
const CX = SCREEN.x + SCREEN.w / 2; // 192
const VALANCE = { x0: 26, x1: W - 26, y0: 12, y1: 26 };
const FLOOR_Y = 134;
/** Kursi barisan kita (depan kamera). */
const SEAT_TOP = 182;
const SEAT_W = 50;
const GAP = 8;
const HANDS_X = 214; // tengah sela kursi A | B
function seatX(i: -2 | -1 | 1 | 2) {
  // Sisi kiri kursi. -1 = A, 1 = B.
  if (i < 0) return HANDS_X - GAP / 2 - SEAT_W - (SEAT_W + GAP) * (-i - 1);
  return HANDS_X + GAP / 2 + (SEAT_W + GAP) * (i - 1);
}

/** Tepi dalam tirai kiri di baris y (tirai diikat di y ≈ 100). */
function curtainInner(y: number) {
  const top = VALANCE.y1;
  const tie = 100;
  if (y <= tie) {
    const t = (y - top) / (tie - top);
    return SCREEN.x + 4 - (SCREEN.x + 4 - 78) * (t * t * (3 - 2 * t));
  }
  return 78 + ((y - tie) / (FLOOR_Y + 14 - tie)) * 12;
}
const CURTAIN_OUTER = 30;

// ---------------------------------------------------------------------------
// Lapisan
// ---------------------------------------------------------------------------
function room(p: Pix, f: number) {
  // Plafon gelap + dinding panel akustik.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = Math.min(1, y / 70);
      p.set(x, y, dither(x, y, t) ? P.wall : P.ceilTop);
    }
  for (let x = 2; x < W; x += 9) {
    for (let y = 30; y < FLOOR_Y + 10; y++) {
      p.set(x, y, P.wallLine);
      if (dither(x + 1, y, 0.35)) p.set(x + 1, y, P.wallPanel);
    }
  }
  // Plafon bintang (serat optik): titik kecil, sebagian kelap-kelip.
  const r = rng(41);
  for (let n = 0; n < 120; n++) {
    const x = Math.floor(r() * W);
    const y = Math.floor(r() * 30 * (0.4 + 0.6 * r()));
    const phase = Math.floor(r() * FRAMES);
    const big = r() > 0.92;
    const on = (f + phase) % FRAMES < (big ? 5 : 6);
    const c = r() > 0.6 ? C.ivory : r() > 0.5 ? C.gray : mix(C.teal, C.ivory, 0.4);
    if (!on) {
      p.set(x, y, C.subtle);
      continue;
    }
    p.set(x, y, c);
    if (big) {
      p.set(x - 1, y, mix(c, P.ceilTop, 0.5));
      p.set(x + 1, y, mix(c, P.ceilTop, 0.5));
      p.set(x, y - 1, mix(c, P.ceilTop, 0.5));
      p.set(x, y + 1, mix(c, P.ceilTop, 0.5));
    }
  }
  // Lantai.
  p.rect(0, FLOOR_Y, W, H - FLOOR_Y, P.floor);
}

function sconce(p: Pix, x: number, y: number) {
  // Lampu dinding art deco: kipas emas, cahaya naik ke dinding.
  p.glow(x, y - 10, 16, 30, C.gold, 0.32, 4);
  p.glow(x, y + 4, 9, 8, C.gold, 0.25, 3);
  p.art(x - 5, y - 4, ['.g.g.g.g.', 'ggGgGgGgg', '.gGGGGGg.', '..gGGGg..', '...gDg...', '....D....', '...DDD...'], {
    g: P.goldDark,
    G: P.goldLight,
    D: '#6f5321',
  });
  p.set(x - 1, y - 5, C.ivory);
  p.set(x + 1, y - 5, C.ivory);
}

function screen(p: Pix, f: number) {
  const { x, y, w, h } = SCREEN;
  // Dinding hitam di belakang layar (proscenium), polos biar layar jadi pusat.
  p.rect(CURTAIN_OUTER + 10, VALANCE.y1 - 2, W - 2 * (CURTAIN_OUTER + 10), FLOOR_Y - VALANCE.y1 + 2, '#0c0f13');
  // Bingkai masking hitam + bayangan.
  p.rect(x - 4, y - 3, w + 8, h + 6, '#07090c');
  const sky = [mix(C.blue, C.ink, 0.35), C.blue, C.purple, C.magenta, C.red, C.orange, '#f3a64a'];
  for (let j = 0; j < HORIZON - y; j++) {
    const t = j / (HORIZON - y);
    // Pita gradasi bertingkat (khas sunset pixel), dither cuma di sela pita.
    const bands = 14;
    const u = t * bands;
    const lo = Math.floor(u);
    for (let i = 0; i < w; i++) {
      const pick = dither(x + i, y + j, (u - lo) ** 2) ? lo + 1 : lo;
      p.set(x + i, y + j, along(sky, pick / bands));
    }
  }
  // Bintang di langit atas layar.
  const r = rng(7);
  for (let n = 0; n < 26; n++) {
    const sx = x + 2 + Math.floor(r() * (w - 4));
    const sy = y + 2 + Math.floor(r() * 22);
    if ((f + n) % 7 !== 0) p.set(sx, sy, r() > 0.5 ? C.ivory : mix(C.ivory, C.blue, 0.4));
  }
  // Matahari retro bergaris.
  const sunR = 22;
  for (let j = -sunR; j < 0; j++)
    for (let i = -sunR; i <= sunR; i++) {
      if (i * i + j * j > sunR * sunR) continue;
      const t = (j + sunR) / sunR; // 0 atas .. 1 horizon
      const gapRow = t > 0.45 && Math.floor((t - 0.45) * 18) % 2 === 1 && (j + sunR) % 3 !== 0;
      if (gapRow) continue;
      p.set(CX + i, HORIZON + j, along(['#fff1c4', '#ffd36e', C.orange, C.red, C.magenta], t * 0.95));
    }
  p.glow(CX, HORIZON - 8, 60, 30, '#ffb35c', 0.22, 4);
  // Gunung dua lapis (siluet ungu), lembah di tengah biar matahari kelihatan.
  const ridge = (seed: number, amp: number, base: number, col: Hex, dip: number) => {
    const rr = rng(seed);
    const pts: number[] = [];
    let v = 0;
    for (let i = 0; i < w; i++) {
      v += (rr() - 0.5) * 2.2;
      v *= 0.94;
      const valley = Math.exp(-(((x + i - CX) / dip) ** 2));
      pts.push(Math.round(base - amp * (0.6 + 0.4 * Math.sin(i / 13 + seed)) * (1 - valley * 0.85) - v));
    }
    pts.forEach((top, i) => {
      for (let yy = top; yy < HORIZON; yy++) p.set(x + i, yy, col);
      p.set(x + i, top, mix(col, '#ff9e7a', 0.35));
    });
  };
  ridge(3, 13, HORIZON, mix(C.purple, C.magenta, 0.3), 30);
  ridge(9, 7, HORIZON + 1, mix(C.purple, C.ink, 0.35), 24);
  // Laut: biru tua → teal, pantulan matahari berkilau (geser tiap frame).
  const sea = [mix(C.purple, C.blue, 0.55), mix(C.blue, C.teal, 0.35), mix(C.teal, C.ink, 0.25), mix(C.teal, C.ink, 0.5)];
  for (let j = 0; j < y + h - HORIZON; j++) {
    const t = j / (y + h - HORIZON);
    const bands = 7;
    const u = t * bands;
    const lo = Math.floor(u);
    for (let i = 0; i < w; i++) {
      const pick = dither(x + i, HORIZON + j, (u - lo) ** 3) ? lo + 1 : lo;
      p.set(x + i, HORIZON + j, along(sea, pick / bands));
    }
  }
  for (let j = 1; j < y + h - HORIZON; j += 2) {
    const t = j / (y + h - HORIZON);
    const half = Math.round((sunR * 0.9 - t * 12) * (0.75 + 0.25 * Math.sin(j * 1.7 + f * 0.8)));
    const shift = Math.round(Math.sin(j * 0.9 + f * (Math.PI / 4)) * 2);
    for (let i = -half; i <= half; i++) {
      if ((i + j + f) % 5 === 0) continue;
      p.set(CX + i + shift, HORIZON + j, along(['#ffd36e', C.orange, C.red, C.magenta], t + Math.abs(i) / (half + 1) * 0.3));
    }
    // Kilau kecil di laut (warna teal) yang berpindah.
    const rr = rng(100 + j);
    for (let n = 0; n < 3; n++) {
      const sx = x + Math.floor(rr() * w);
      if (Math.abs(sx - CX) > sunR && (n + f + j) % 4 === 0) p.rect(sx, HORIZON + j, 3, 1, mix(C.teal, C.ivory, 0.35));
    }
  }
  // Burung kecil.
  for (const [bx, by] of [
    [x + 40, y + 30],
    [x + 48, y + 26],
    [x + 132, y + 36],
  ] as const) {
    const flap = (f + bx) % 4 < 2;
    p.art(bx, by, flap ? ['d...d', '.d.d.', '..d..'] : ['.....', 'ddddd', '..d..'], { d: mix(C.purple, C.ink, 0.5) });
  }
  // Vignette tipis di dalam layar.
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const d = Math.max(Math.abs(i - w / 2) / (w / 2), Math.abs(j - h / 2) / (h / 2));
      if (d > 0.9) {
        const c = p.get(x + i, y + j);
        if (c && dither(x + i, y + j, (d - 0.9) * 6)) p.set(x + i, y + j, mix(c, C.ink, 0.35));
      }
    }
}

function curtains(p: Pix) {
  for (const side of [-1, 1] as const) {
    const m = new Mask();
    for (let y = VALANCE.y1 - 2; y < FLOOR_Y + 14; y++) {
      const inner = curtainInner(y);
      for (let x = CURTAIN_OUTER; x <= inner; x++) m.set(side < 0 ? x : W - 1 - x, y);
    }
    m.each((x, y) => {
      const lx = side < 0 ? x : W - 1 - x;
      const inner = curtainInner(y);
      const u = (lx - CURTAIN_OUTER) / Math.max(1, inner - CURTAIN_OUTER);
      const folds = 5.5;
      const fold = (u * folds + (y > 100 ? (y - 100) * 0.004 : 0)) % 1;
      const v = 0.5 + 0.5 * Math.cos(fold * Math.PI * 2); // 1 = puncak lipatan
      const light = v * (0.55 + 0.45 * u) - (y > 100 ? 0.08 : 0); // makin dekat layar makin terang
      let c: Hex;
      if (light > 0.78) c = dither(x, y, (light - 0.78) * 4) ? P.velvetHi : P.velvet;
      else if (light > 0.5) c = dither(x, y, (light - 0.5) * 3.5) ? P.velvet : P.velvetMid;
      else if (light > 0.22) c = dither(x, y, (light - 0.22) * 3.5) ? P.velvetMid : P.velvetShadow;
      else c = dither(x, y, light * 4.5) ? P.velvetShadow : P.velvetDeep;
      p.set(x, y, c);
    });
    // Tepi dalam kena cahaya layar.
    for (let y = VALANCE.y1; y < FLOOR_Y + 14; y++) {
      const inner = Math.floor(curtainInner(y));
      const ex = side < 0 ? inner : W - 1 - inner;
      p.set(ex, y, mix(P.velvetHi, P.rim, 0.45));
      if (y < 100) p.set(ex - side, y, mix(P.velvet, P.rim, 0.25));
    }
    // Tali pengikat emas + rumbai.
    const tieY = 100;
    const ti = Math.floor(curtainInner(tieY));
    for (let x = CURTAIN_OUTER - 1; x <= ti + 1; x++) {
      const xx = side < 0 ? x : W - 1 - x;
      p.set(xx, tieY - 1, P.goldDark);
      p.set(xx, tieY, (x & 1) === 0 ? P.goldLight : C.gold);
      p.set(xx, tieY + 1, P.goldDark);
    }
    const tx = side < 0 ? ti + 2 : W - 1 - ti - 2;
    p.art(tx - 2, tieY - 1, ['.GG.', 'GggG', '.gg.', '.gg.', 'gGgg', 'gggg', 'gDgD', 'D.D.'], {
      G: P.goldLight,
      g: C.gold,
      D: P.goldDark,
    });
  }
  // Valance (penutup atas) bergelombang dengan les emas + lampu marquee kecil.
  const v = new Mask();
  v.rect(VALANCE.x0, VALANCE.y0, VALANCE.x1 - VALANCE.x0, VALANCE.y1 - VALANCE.y0 - 4);
  for (let x = VALANCE.x0; x < VALANCE.x1; x += 16) v.ellipse(x + 8, VALANCE.y1 - 5, 8.5, 5);
  paint(p, v, (x, y, t) => ramp(x, y, t * 1.1, P.velvet, P.velvetMid, P.velvetShadow));
  for (let x = VALANCE.x0; x < VALANCE.x1; x++) {
    p.set(x, VALANCE.y0, P.goldDark);
    p.set(x, VALANCE.y0 + 1, (x & 1) === 0 ? C.gold : P.goldLight);
  }
  // Les emas di bawah lengkungan.
  v.each((x, y) => {
    if (!v.has(x, y + 1)) {
      p.set(x, y, C.gold);
      p.set(x, y + 1, P.goldDark);
    }
  });
}

function valanceBulbs(p: Pix, f: number) {
  // Lampu kecil di tiap ujung lengkungan valance, nyala bergiliran (chase).
  for (let x = VALANCE.x0, i = 0; x <= VALANCE.x1; x += 16, i++) {
    const on = (i + f) % 3 !== 0;
    const cx = x;
    const cy = VALANCE.y1 - 3;
    if (on) p.glow(cx, cy + 1, 4, 4, C.gold, 0.5, 3);
    p.set(cx, cy, on ? C.ivory : P.goldDark);
    p.set(cx, cy + 1, on ? P.goldLight : P.goldDark);
  }
}

/** Ornamen kipas art deco emas di tengah valance (original, bukan logo): setengah matahari bersinar + bintang kecil. */
function ornament(p: Pix, f: number) {
  const cx = CX;
  const base = VALANCE.y0 + 8;
  p.glow(cx, base - 2, 20, 10, C.gold, 0.3, 6);
  // Sinar kipas bergantian panjang-pendek.
  for (let k = -6; k <= 6; k++) {
    const a = (k / 6) * (Math.PI * 0.45) - Math.PI / 2;
    const len = k % 2 === 0 ? 12 : 9;
    for (let r = 6; r <= len; r++) {
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(base + Math.sin(a) * r);
      p.set(x, y, r === len ? P.goldLight : C.gold);
    }
  }
  // Setengah lingkaran pusat bertingkat.
  for (let j = -5; j <= 0; j++)
    for (let i = -5; i <= 5; i++) {
      const d = Math.hypot(i, j);
      if (d > 5.4) continue;
      p.set(cx + i, base + j, d > 4.2 ? P.goldDark : d > 2.6 ? C.gold : P.goldLight);
    }
  p.rect(cx - 7, base + 1, 15, 1, P.goldDark);
  // Bintang kecil di puncak (kedip).
  const sy = base - 15;
  const on = f % 4 < 2;
  p.set(cx, sy, C.ivory);
  if (on) {
    p.set(cx - 1, sy, P.goldLight);
    p.set(cx + 1, sy, P.goldLight);
    p.set(cx, sy - 1, P.goldLight);
    p.set(cx, sy + 1, P.goldLight);
  }
}

/** Lampu lorong kecil di ujung tiap baris kursi (kiri & kanan). */
function aisleLights(p: Pix) {
  for (const [y, x0] of [
    [143, 6],
    [153, 4],
    [167, 2],
  ] as const) {
    for (const x of [x0, W - 1 - x0 - 2]) {
      p.glow(x + 1, y + 3, 6, 3, C.gold, 0.35, 4);
      p.rect(x, y, 3, 2, '#2a2f36');
      p.rect(x, y + 1, 3, 1, P.goldLight);
    }
  }
}

function stage(p: Pix) {
  // Panggung tipis di bawah layar + strip LED.
  p.rect(70, SCREEN.y + SCREEN.h + 3, W - 140, 6, '#12161b');
  p.rect(70, SCREEN.y + SCREEN.h + 3, W - 140, 1, mix('#12161b', P.rim, 0.35));
  for (let x = 74; x < W - 74; x += 5) p.set(x, SCREEN.y + SCREEN.h + 6, mix(C.gold, '#12161b', 0.35));
}

/** Cahaya layar ke ruangan: dinding, tirai dalam, lantai. */
function screenSpill(p: Pix) {
  const inScreen = (x: number, y: number) => x >= SCREEN.x - 4 && x < SCREEN.x + SCREEN.w + 4 && y >= SCREEN.y - 3 && y < SCREEN.y + SCREEN.h + 3;
  const cy = SCREEN.y + SCREEN.h / 2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (inScreen(x, y)) continue;
      const d = Math.hypot((x - CX) / 200, (y - cy) / 120);
      if (d < 1) light(p, x, y, '#e8846f', (1 - d) ** 1.5 * 0.22, 8);
      const d2 = Math.hypot((x - CX) / 130, (y - (SCREEN.y + SCREEN.h + 8)) / 20);
      if (d2 < 1) light(p, x, y, '#f0a070', (1 - d2) ** 1.4 * 0.3, 8);
    }
}

/** Barisan kursi kosong di depan (makin jauh makin kecil), tepi atas kena cahaya layar. */
function rows(p: Pix) {
  const defs = [
    { top: 137, h: 7, w: 11, gap: 2, off: 0 },
    { top: 146, h: 9, w: 14, gap: 2, off: 7 },
    { top: 157, h: 12, w: 18, gap: 3, off: 3 },
  ];
  for (const d of defs) {
    for (let x = -d.off; x < W; x += d.w + d.gap) {
      const m = new Mask();
      m.rect(x, d.top + 2, d.w, d.h - 2).ellipse(x + d.w / 2, d.top + 3, d.w / 2, 3);
      paint(p, m, (i, j, t) => ramp(i, j, t * 1.4 + 0.2, P.seatHi, P.seat, P.seatLo));
      const near = 1 - Math.min(1, Math.abs(x + d.w / 2 - CX) / 200);
      rim(p, m, P.seatEdge, { top: 1, side: false, strength: 0.5 + near * 0.5 });
      // Bayangan sela kursi.
      for (let j = d.top + 3; j < d.top + d.h; j++) p.set(x + d.w, j, P.floor);
    }
  }
}

/** Sorot proyektor dari belakang kepala kita ke layar + debu melayang. */
function beam(p: Pix, f: number) {
  const apex: [number, number] = [CX + 18, -30];
  const tl: [number, number] = [SCREEN.x + 8, SCREEN.y + 4];
  const tr: [number, number] = [SCREEN.x + SCREEN.w - 8, SCREEN.y + 4];
  const m = new Mask().poly([apex, tr, tl]);
  m.each((x, y) => {
    const s = 1 - y / (SCREEN.y + 6);
    // Garis sinar (lebih terang di beberapa sudut).
    const ang = Math.atan2(x - apex[0], y - apex[1]);
    const ray = 0.5 + 0.5 * Math.sin(ang * 60);
    light(p, x, y, '#fff3dc', (0.07 + 0.1 * ray ** 3) * (0.3 + 0.7 * s), 10);
  });
  const r = rng(77);
  for (let n = 0; n < 70; n++) {
    const t = r();
    const lane = r();
    const x0 = apex[0] + (tl[0] + (tr[0] - tl[0]) * lane - apex[0]) * t;
    const y0 = apex[1] + (tl[1] - apex[1]) * t;
    const drift = (f / FRAMES) * Math.PI * 2;
    const x = Math.round(x0 + Math.sin(drift + n) * 2);
    const y = Math.round(y0 + ((f * 0.6 + n) % 6) - 3);
    if (!m.has(x, y)) continue;
    p.set(x, y, r() > 0.4 ? mix(C.ivory, C.gold, 0.3) : C.ivory);
  }
}

/** Lampu untai (fairy lights) melengkung di depan, warna logo, kelap-kelip. */
function fairyLights(p: Pix, f: number) {
  const strands = [
    { x0: -6, y0: 2, x1: W + 6, y1: 4, sag: 26, step: 11, phase: 0 },
    { x0: -6, y0: 30, x1: 70, y1: 0, sag: 10, step: 10, phase: 3 },
    { x0: W - 70, y0: 0, x1: W + 6, y1: 30, sag: 10, step: 10, phase: 5 },
  ];
  for (const s of strands) {
    const pts: [number, number][] = [];
    const n = Math.ceil(s.x1 - s.x0);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([s.x0 + (s.x1 - s.x0) * t, s.y0 + (s.y1 - s.y0) * t + Math.sin(Math.PI * t) * s.sag]);
    }
    for (const [x, y] of pts) p.set(x, y, P.wire);
    let k = 0;
    for (let i = 4; i < pts.length; i += s.step, k++) {
      const [x, y] = pts[i]!;
      const col = LOGO[(k + s.phase) % LOGO.length]!;
      const tw = (k * 3 + f + s.phase) % FRAMES;
      const on = tw < 6;
      const bright = tw === 0 || tw === 3;
      const bx = Math.round(x);
      const by = Math.round(y) + 2;
            if (on) p.glow(bx + 0.5, by + 1.5, bright ? 7 : 5, bright ? 7 : 5, col, bright ? 0.6 : 0.42, 4);
      const body = on ? mix(col, C.ivory, bright ? 0.5 : 0.2) : mix(col, C.ink, 0.45);
      p.set(bx, by - 1, '#3a3f47');
      p.rect(bx - 1, by, 3, 3, body);
      p.set(bx - 1, by, on ? mix(col, C.ivory, 0.85) : mix(col, C.ink, 0.25));
      p.set(bx, by + 3, on ? col : mix(col, C.ink, 0.6));
      if (on) {
        p.set(bx - 1, by + 2, col);
        p.set(bx + 1, by + 2, mix(col, C.ink, 0.15));
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Barisan kita: kursi, dua karakter, gandengan, popcorn, soda
// ---------------------------------------------------------------------------
function seatBack(p: Pix, x: number) {
  const m = new Mask();
  m.rect(x, SEAT_TOP + 7, SEAT_W, H - SEAT_TOP);
  m.ellipse(x + SEAT_W / 2, SEAT_TOP + 8, SEAT_W / 2, 8);
  paint(p, m, (i, j, t) => {
    let c = ramp(i, j, t * 1.6 + 0.12, P.seatHi, P.seat, P.seatLo);
    // Jahitan tufting: garis diagonal + kancing.
    const u = i - x;
    const v = j - SEAT_TOP;
    if (v > 10 && (u + v) % 12 === 0) c = mix(c, C.ink, 0.25);
    if (v > 10 && (u - v + 60) % 12 === 0) c = mix(c, C.ink, 0.25);
    if (v > 10 && (u + v) % 12 === 6 && (u - v + 60) % 12 === 6) c = mix(c, P.seatEdge, 0.4);
    return c;
  });
  rim(p, m, P.seatEdge, { top: 2, side: true, sideTo: 0.15, strength: 0.85 });
  // Piping di pinggir.
  for (let j = SEAT_TOP + 10; j < H; j++) {
    p.set(x, j, P.seatLo);
    p.set(x + SEAT_W - 1, j, P.seatLo);
  }
  // Pelat nomor kuningan (tanpa tulisan).
  const px = x + SEAT_W / 2 - 5;
  const py = SEAT_TOP + 16;
  p.rect(px, py, 10, 5, P.goldDark);
  p.rect(px + 1, py + 1, 8, 3, C.gold);
  p.rect(px + 3, py + 2, 1, 1, P.goldDark);
  p.rect(px + 5, py + 2, 2, 1, P.goldDark);
  p.set(px + 1, py + 1, P.goldLight);
}

/** Sela antar kursi: gelap, sandaran tangan di bawah. */
function gapShadow(p: Pix, x: number) {
  for (let j = SEAT_TOP + 4; j < H; j++) for (let i = x; i < x + GAP; i++) p.set(i, j, j > SEAT_TOP + 22 ? '#0a0c10' : '#0d1015');
  p.rect(x - 1, SEAT_TOP + 22, GAP + 2, 3, '#252c35');
  p.rect(x - 1, SEAT_TOP + 22, GAP + 2, 1, mix('#252c35', P.rim, 0.25));
}

interface Who {
  cx: number;
  /** Puncak kepala. */
  top: number;
  lean: number;
  shirt: Hex;
  skin: Hex;
}

/** A (kiri): rambut keriting, hoodie oranye dengan tudung terlipat di punggung. */
function personA(p: Pix, w: Who) {
  const { cx, top } = w;
  const hx = cx + w.lean;
  // Badan (bahu) dulu.
  const body = new Mask();
  body.poly([
    [cx - 25, SEAT_TOP + 10],
    [cx - 22, top + 40],
    [cx - 12, top + 34],
    [cx + 12, top + 34],
    [cx + 22, top + 40],
    [cx + 25, SEAT_TOP + 10],
  ]);
  body.ellipse(cx - 18, top + 42, 8, 6).ellipse(cx + 18, top + 42, 8, 6);
  const shirtHi = mix(w.shirt, C.ivory, 0.12);
  const shirt = mix(w.shirt, C.ink, 0.38);
  const shirtLo = mix(w.shirt, C.ink, 0.62);
  paint(p, body, (x, y, t) => ramp(x, y, t * 1.3 + 0.15, shirtHi, shirt, shirtLo));
  rim(p, body, mix(w.shirt, P.rim, 0.6), { top: 2, sideTo: 0.5 });
  // Jahitan tengah punggung + rusuk bawah.
  for (let y = top + 46; y < SEAT_TOP + 4; y++) if (y % 2) p.set(cx, y, shirtLo);
  // Leher.
  p.rect(hx - 4, top + 26, 8, 9, mix(w.skin, C.ink, 0.35));
  p.rect(hx - 4, top + 26, 8, 1, mix(w.skin, C.ink, 0.5));
  // Tudung terlipat (gumpalan bulat di punggung atas).
  const hood = new Mask().ellipse(cx, top + 38, 14, 7).ellipse(cx, top + 43, 10, 5);
  paint(p, hood, (x, y, t) => ramp(x, y, t * 1.2, mix(w.shirt, C.ivory, 0.08), mix(w.shirt, C.ink, 0.25), mix(w.shirt, C.ink, 0.5)));
  rim(p, hood, mix(w.shirt, P.rim, 0.7), { top: 1, sideTo: 0.4 });
  for (let i = -9; i <= 9; i++) p.set(cx + i, top + 36 + Math.round((i * i) / 30), mix(w.shirt, C.ink, 0.65)); // lipatan tudung
  // Telinga.
  for (const s of [-1, 1]) {
    const ear = new Mask().ellipse(hx + s * 11, top + 17, 2.5, 3.5);
    paint(p, ear, (x, y, t) => ramp(x, y, t, mix(w.skin, P.rim, 0.25), mix(w.skin, C.ink, 0.2), mix(w.skin, C.ink, 0.45)));
  }
  // Rambut keriting: gabungan lingkaran kecil, tiap ikal punya kilau di atas.
  const hair = new Mask();
  const r = rng(5);
  hair.ellipse(hx, top + 12, 11, 12);
  const curls: [number, number, number][] = [];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 7) {
    const cxx = hx + Math.cos(a) * 10.5;
    const cyy = top + 12 + Math.sin(a) * 11;
    if (cyy > top + 22) continue; // bawah rambut lebih rapat (tengkuk)
    const rr = 3 + r() * 1.2;
    curls.push([cxx, cyy, rr]);
    hair.ellipse(cxx, cyy, rr, rr);
  }
  for (let n = 0; n < 9; n++) {
    const cxx = hx - 7 + r() * 14;
    const cyy = top + 4 + r() * 14;
    curls.push([cxx, cyy, 2.6]);
  }
  hair.rect(hx - 8, top + 18, 16, 6);
  const hairHi = '#5a4134';
  const hairBase = '#33251f';
  const hairLo = '#1d1512';
  paint(p, hair, (x, y, t) => ramp(x, y, t * 1.25 + 0.05, hairHi, hairBase, hairLo));
  for (const [ccx, ccy, rr] of curls) {
    for (let a = -2.6; a < -0.6; a += 0.25) {
      const x = Math.round(ccx + Math.cos(a) * (rr - 0.6));
      const y = Math.round(ccy + Math.sin(a) * (rr - 0.6));
      if (hair.has(x, y)) p.set(x, y, y < top + 10 ? '#7b5b47' : hairHi);
    }
    const ix = Math.round(ccx + rr * 0.6);
    const iy = Math.round(ccy + rr * 0.6);
    if (hair.has(ix, iy)) p.set(ix, iy, hairLo);
  }
  rim(p, hair, P.rim, { top: 1, sideTo: 0.75 });
}

/** B (kanan): rambut bob dengan kilau halo + jepit pita, kardigan teal rajut dengan kerah kemeja gading. */
function personB(p: Pix, w: Who) {
  const { cx, top } = w;
  const hx = cx + w.lean;
  const body = new Mask();
  body.poly([
    [cx - 23, SEAT_TOP + 10],
    [cx - 20, top + 41],
    [cx - 10, top + 35],
    [cx + 10, top + 35],
    [cx + 20, top + 41],
    [cx + 23, SEAT_TOP + 10],
  ]);
  body.ellipse(cx - 16, top + 43, 7.5, 6).ellipse(cx + 16, top + 43, 7.5, 6);
  const knitHi = mix(w.shirt, C.ivory, 0.15);
  const knit = mix(w.shirt, C.ink, 0.3);
  const knitLo = mix(w.shirt, C.ink, 0.58);
  paint(p, body, (x, y, t) => {
    const c = ramp(x, y, t * 1.3 + 0.12, knitHi, knit, knitLo);
    // Tekstur rajut: rusuk vertikal tiap 3 piksel, selang-seling.
    return (x - cx) % 3 === 0 && (y & 1) === 0 ? mix(c, C.ink, 0.22) : c;
  });
  rim(p, body, mix(w.shirt, P.rim, 0.55), { top: 2, sideTo: 0.5 });
  // Leher + kerah kemeja gading.
  p.rect(hx - 4, top + 27, 8, 8, mix(w.skin, C.ink, 0.35));
  p.art(cx - 7, top + 33, ['WWWW.....WWWW', '.WWWWW.WWWWW.', '..wWWWWWWWw..', '....wwwww....'], { W: C.ivory, w: C.gray });
  // Rambut bob: kepala + potongan lurus sejajar dagu, sedikit melengkung ke dalam.
  const hair = new Mask();
  hair.ellipse(hx, top + 12, 12, 12.5);
  hair.poly([
    [hx - 13, top + 12],
    [hx + 13, top + 12],
    [hx + 13, top + 27],
    [hx + 10, top + 29],
    [hx - 10, top + 29],
    [hx - 13, top + 27],
  ]);
  const hairHi = '#4a3550';
  const hairBase = '#2a1e2e';
  const hairLo = '#18111b';
  paint(p, hair, (x, y, t) => {
    let c = ramp(x, y, t * 1.1 + 0.08, hairHi, hairBase, hairLo);
    if ((x - hx + 40) % 4 === 0 && y > top + 6) c = mix(c, hairLo, 0.6); // helai
    return c;
  });
  // Kilau halo (khas rambut gaya kartun).
  for (let i = -8; i <= 3; i++) {
    const y = top + 7 + Math.round((i * i) / 22);
    if (i === -2) continue; // celah kecil = kilau dua potong
    if (hair.has(hx + i, y)) p.set(hx + i, y, mix(hairHi, P.rimPink, 0.5));
    if (hair.has(hx + i, y + 1) && i > -6 && i < 1) p.set(hx + i, y + 1, mix(hairHi, P.rimPink, 0.22));
  }
  rim(p, hair, P.rimPink, { top: 1, sideTo: 0.7 });
  // Ujung bob melengkung (bayangan dalam) + sedikit kena cahaya.
  for (let i = -10; i <= 10; i++) p.set(hx + i, top + 29, hairLo);
  for (let i = -9; i <= 9; i += 3) p.set(hx + i, top + 28, mix(hairBase, P.rimPink, 0.18));
  // Jepit pita gading-emas di sisi kanan belakang.
  p.art(hx + 2, top + 13, ['oo...oo', 'oWo.oWo', 'oWWkWWo', 'oWgkgWo', 'oo.k.oo', '..g.g..', '.g...g.'], {
    o: '#c9c2b8',
    W: C.ivory,
    g: mix(C.ivory, C.gold, 0.4),
    k: C.gold,
  });
}

/** Tangan gandengan di sela kursi: lengan A (oranye) dari kiri, lengan B (teal) dari kanan. */
function holdingHands(p: Pix, a: Who, b: Who) {
  const gx = HANDS_X;
  const hy = SEAT_TOP + 16;
  const armA = new Mask().stroke(a.cx + 19, a.top + 46, gx - 3, hy - 1, 3.2);
  const armB = new Mask().stroke(b.cx - 18, b.top + 47, gx + 3, hy - 1, 3.2);
  for (const [m, col] of [
    [armA, a.shirt],
    [armB, b.shirt],
  ] as const) {
    paint(p, m, (x, y, t) => ramp(x, y, t * 1.2 + 0.1, mix(col, C.ivory, 0.1), mix(col, C.ink, 0.35), mix(col, C.ink, 0.6)));
    rim(p, m, mix(col, P.rim, 0.6), { top: 1, sideTo: 0.5 });
  }
  // Tangan bertaut (jari selang-seling).
  const sa = mix(a.skin, C.ink, 0.15);
  const sb = mix(b.skin, C.ink, 0.15);
  p.art(gx - 5, hy - 3, ['..aab..', '.aabbb.', 'aababbb', 'abababb', '.ababb.', '..aab..'], { a: sa, b: sb });
  p.set(gx - 2, hy - 3, mix(a.skin, P.rim, 0.5));
  p.set(gx + 1, hy - 3, mix(b.skin, P.rim, 0.5));
  // Gelang manik kecil di pergelangan B (detail lucu).
  p.set(gx + 4, hy - 2, C.gold);
  p.set(gx + 5, hy - 1, C.ivory);
}

/** Ember popcorn bergaris warna A/B di cupholder kiri A. */
function popcorn(p: Pix, x: number) {
  const top = SEAT_TOP - 6;
  const m = new Mask().poly([
    [x - 7, top],
    [x + 7, top],
    [x + 5, top + 20],
    [x - 5, top + 20],
  ]);
  m.each((i, j) => {
    const stripe = Math.floor((i - (x - 7)) / 2.4);
    const c = stripe % 3 === 0 ? C.orange : stripe % 3 === 1 ? C.ivory : C.teal;
    const shade = (j - top) / 20;
    p.set(i, j, mix(c, C.ink, 0.15 + shade * 0.4));
  });
  rim(p, m, P.rim, { top: 1, side: true, sideTo: 0.3, strength: 0.6 });
  p.rect(x - 7, top, 15, 1, mix(C.ivory, C.gold, 0.3));
  // Gundukan popcorn.
  const r = rng(12);
  for (let n = 0; n < 26; n++) {
    const px = x - 6 + Math.round(r() * 12);
    const py = top - 1 - Math.round(r() * (5 - Math.abs(px - x) * 0.45));
    p.set(px, py, r() > 0.35 ? '#fff4d6' : '#f2cf73');
    if (r() > 0.6) p.set(px + 1, py, '#fff4d6');
  }
  p.set(x - 2, top - 6, '#fff4d6');
  p.set(x + 1, top - 7, '#f2cf73');
}

/** Gelas soda teal dengan tutup + sedotan di cupholder kanan B. */
function soda(p: Pix, x: number) {
  const top = SEAT_TOP - 4;
  const m = new Mask().poly([
    [x - 5, top],
    [x + 5, top],
    [x + 4, top + 18],
    [x - 4, top + 18],
  ]);
  paint(p, m, (i, j, t) => (j - top === 6 || j - top === 7 ? C.ivory : ramp(i, j, t * 1.2, mix(C.teal, C.ivory, 0.15), mix(C.teal, C.ink, 0.2), mix(C.teal, C.ink, 0.5))));
  p.rect(x - 6, top - 1, 13, 2, '#e8e6e1');
  p.rect(x - 4, top - 2, 9, 1, '#cfcac2');
  p.line(x + 1, top - 2, x + 3, top - 11, C.red);
  p.line(x + 2, top - 2, x + 4, top - 11, mix(C.red, C.ivory, 0.5));
  // Pola kecil hati di gelas.
  p.art(x - 2, top + 10, ['g.g', 'ggg', '.g.'], { g: mix(C.ivory, C.teal, 0.3) });
}

/** Hati kecil yang naik dari gandengan, warna A, B, dan blend. */
function hearts(p: Pix, f: number) {
  const shapes = [
    { col: C.orange, phase: 0, dx: -6 },
    { col: C.teal, phase: 3, dx: 5 },
    { col: C.magenta, phase: 6, dx: -1 },
  ];
  for (const s of shapes) {
    const k = (f + s.phase) % FRAMES;
    const rise = k * 6 + (s.phase % 2) * 3;
    const y = SEAT_TOP + 4 - Math.round(rise);
    const x = HANDS_X + s.dx + Math.round(Math.sin((k + s.phase) * 0.9) * 2);
    const fade = k / (FRAMES - 1);
    const art = k < 1 ? ['h.h', 'hhh', '.h.'] : ['.hh.hh.', 'hHhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'];
    const ink = { h: s.col, H: mix(s.col, C.ivory, 0.6) };
    // Garis luar gelap tipis biar kebaca di atas apa pun, lalu isi. Makin tinggi makin pudar (dither).
    const rows = art;
    if (fade < 0.6)
      rows.forEach((row, j) =>
        [...row].forEach((ch, i) => {
          if (ch === '.') return;
          const px = x + i - Math.floor(row.length / 2);
          for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            const nx = i + ox;
            const ny = j + oy;
            const inside = rows[ny]?.[nx] && rows[ny]![nx] !== '.';
            if (!inside) p.set(px + ox, y + j + oy, mix(s.col, C.ink, 0.7));
          }
        }),
      );
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '.' || !ink[ch as 'h' | 'H']) return;
        const px = x + i - Math.floor(row.length / 2);
        const py = y + j;
        if (dither(px, py, Math.max(0, fade - 0.35) * 1.3)) return;
        p.set(px, py, ink[ch as 'h' | 'H']);
      }),
    );
  }
}

/** Kilau bintang 4 sudut (sparkle) di sekitar layar & tirai. */
function sparkles(p: Pix, f: number) {
  const spots: [number, number, number][] = [
    [88, 48, 0],
    [300, 64, 2],
    [62, 118, 4],
    [330, 112, 6],
    [140, 22, 1],
    [262, 26, 5],
    [36, 80, 3],
  ];
  for (const [x, y, ph] of spots) {
    const k = (f + ph) % FRAMES;
    if (k > 3) continue;
    const big = k === 1 || k === 2;
    const c = C.ivory;
    p.set(x, y, c);
    const arm = big ? 2 : 1;
    for (let a = 1; a <= arm; a++) {
      const cc = a === arm ? mix(C.ivory, C.gold, 0.5) : c;
      p.set(x - a, y, cc);
      p.set(x + a, y, cc);
      p.set(x, y - a, cc);
      p.set(x, y + a, cc);
    }
  }
}

/** Tiket "admit two" kecil (tanpa tulisan) nyelip di sandaran kursi A, popcorn tumpah di lantai sela kursi. */
function ticket(p: Pix, x: number, y: number) {
  p.art(x, y, ['ttttttttt', 'tGGGGgtNt', 'tGrrrgtNt', 'tGGGGgtNt', 'ttttttttt'], {
    t: '#e8d7a8',
    G: '#d9c28a',
    g: '#cdb57b',
    r: C.red,
    N: '#b99f63',
  });
  // Lubang sobekan.
  p.set(x + 6, y, mix(P.seat, C.ink, 0.2));
  p.set(x + 6, y + 4, mix(P.seat, C.ink, 0.2));
}

function vignette(p: Pix) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - W / 2) / (W / 2);
      const dy = (y - H * 0.45) / (H * 0.62);
      const d = Math.hypot(dx, dy);
      if (d < 0.78) continue;
      const c = p.get(x, y);
      if (!c) continue;
      const t = Math.min(1, (d - 0.78) * 1.4);
      const lvl = dither(x, y, (t * 3) % 1) ? Math.ceil(t * 3) : Math.floor(t * 3);
      if (lvl > 0) p.set(x, y, mix(c, C.ink, lvl * 0.16));
    }
}

export function theater(f = 0): Pix {
  const p = new Pix(W, H);
  room(p, f);
  sconce(p, 13, 70);
  sconce(p, W - 14, 70);
  screen(p, f);
  stage(p);
  curtains(p);
  screenSpill(p);
  rows(p);
  beam(p, f);
  aisleLights(p);
  valanceBulbs(p, f);
  ornament(p, f);
  fairyLights(p, f);

  // Barisan kita.
  const a: Who = { cx: seatX(-1) + SEAT_W / 2, top: 128, lean: 3, shirt: C.orange, skin: C.skin };
  const b: Who = { cx: seatX(1) + SEAT_W / 2, top: 131, lean: -4, shirt: C.teal, skin: '#a9714f' };
  personA(p, a);
  personB(p, b);
  for (const i of [-2, -1, 1, 2] as const) seatBack(p, seatX(i));
  for (const gx of [seatX(-2) + SEAT_W, seatX(-1) + SEAT_W, seatX(1) + SEAT_W]) gapShadow(p, gx);
  holdingHands(p, a, b);
  popcorn(p, seatX(-1) - GAP / 2);
  soda(p, seatX(1) + SEAT_W + GAP / 2);
  ticket(p, seatX(-1) + 6, SEAT_TOP + 28);
  hearts(p, f);
  sparkles(p, f);
  vignette(p);
  return p;
}
