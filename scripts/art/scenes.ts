/** Adegan pixel: kota bioskop malam (landing), atap nonton bareng (penutup), dan 4 latar karakter (item `backdrop`). */
import { C, LOGO, Pix, along, mix, rng, type Hex } from './lib';

const SKY = [C.ink, C.deep, C.bg, '#2b2a45', '#3a2d55'] as const;

function sky(p: Pix, h: number, seed: number, stars = 60, horizon = 1) {
  for (let y = 0; y < h; y++) {
    const t = (y / h) * horizon;
    for (let x = 0; x < p.w; x++) {
      const u = t * (SKY.length - 1);
      const i = Math.floor(u);
      const a = SKY[Math.min(i, SKY.length - 1)]!;
      const b = SKY[Math.min(i + 1, SKY.length - 1)]!;
      p.ditherRect(x, y, 1, 1, a, b, u - i);
    }
  }
  const r = rng(seed);
  for (let n = 0; n < stars; n++) {
    const x = Math.floor(r() * p.w);
    const y = Math.floor(r() * h * 0.7);
    p.set(x, y, r() > 0.75 ? C.ivory : r() > 0.5 ? C.gray : C.subtle);
    if (r() > 0.93) {
      p.set(x - 1, y, C.subtle);
      p.set(x + 1, y, C.subtle);
      p.set(x, y - 1, C.subtle);
      p.set(x, y + 1, C.subtle);
    }
  }
}

function skyline(p: Pix, seed: number, base: number, minH: number, maxH: number, color: Hex, lit: number, from = 0, to = p.w) {
  const r = rng(seed);
  let x = from - Math.floor(r() * 6);
  while (x < to) {
    const w = 8 + Math.floor(r() * 14);
    const h = minH + Math.floor(r() * (maxH - minH));
    p.rect(x, base - h, w, h, color);
    if (r() > 0.6) p.rect(x + Math.floor(w / 2) - 1, base - h - 4, 1, 4, color); // antena
    for (let wy = base - h + 3; wy < base - 2; wy += 3)
      for (let wx = x + 2; wx < x + w - 1; wx += 3) {
        const v = r();
        if (v < lit) p.set(wx, wy, v < lit * 0.25 ? C.gold : v < lit * 0.5 ? mix(C.gold, color, 0.45) : mix(C.blue, color, 0.3));
      }
    x += w + Math.floor(r() * 3);
  }
}

function bulbRow(p: Pix, x0: number, y: number, x1: number, step: number, phase = 0) {
  for (let x = x0, i = 0; x <= x1; x += step, i++) p.set(x, y, (i + phase) % 2 === 0 ? C.ivory : C.gold);
}

function tinyPerson(p: Pix, x: number, y: number, shirt: Hex, hair: Hex = '#3a2b26') {
  // 5 × 9, menghadap depan.
  p.art(x, y, ['.hhh.', '.sss.', '.sss.', 'ccccc', 'ccccc', '.ccc.', '.n.n.', '.n.n.', 'oo.oo'], {
    h: hair,
    s: C.skin,
    c: shirt,
    n: '#2b3341',
    o: C.ivory,
  });
}

/** Landing: kota bioskop malam, marquee 6 warna logo di tengah. 240 × 150. */
export function city(): Pix {
  const p = new Pix(240, 150, C.bg);
  sky(p, 112, 7, 90);
  // Bulan sabit.
  p.disc(206, 20, 7, '#e9e4d6');
  p.disc(209, 18, 6.2, SKY[0]);
  p.glow(120, 100, 150, 46, C.purple, 0.55);
  p.glow(120, 92, 70, 26, C.magenta, 0.45);
  skyline(p, 11, 104, 22, 46, '#1a2029', 0.12);
  skyline(p, 23, 118, 16, 38, '#222934', 0.22, 0, 74);
  skyline(p, 29, 118, 16, 38, '#222934', 0.22, 166, 240);

  // Gedung bioskop.
  const fx = 76;
  const fw = 88;
  p.rect(fx, 50, fw, 68, '#2c3440');
  p.rect(fx - 2, 48, fw + 4, 4, '#39424e');
  p.rect(fx, 52, fw, 1, '#1d232b');
  for (let x = fx + 6; x < fx + fw - 4; x += 10) p.rect(x, 54, 4, 6, mix(C.gold, '#2c3440', 0.35));
  // Papan vertikal (blade) di kiri atas, gradasi logo.
  p.rect(fx + 6, 22, 10, 38, '#1d232b');
  for (let y = 24; y < 58; y++) p.rect(fx + 8, y, 6, 1, along(LOGO, (y - 24) / 34));
  for (let y = 23; y < 59; y += 3) {
    p.set(fx + 6, y, C.ivory);
    p.set(fx + 15, y + 1, C.gold);
  }
  // Marquee: garis horizon 6 warna, bingkai lampu.
  const mx = fx - 8;
  const mw = fw + 16;
  p.rect(mx, 62, mw, 24, '#1a1f26');
  p.rect(mx + 1, 63, mw - 2, 22, '#252c36');
  LOGO.forEach((c, i) => p.rect(mx + 4, 66 + i * 3, mw - 8, 2, c));
  bulbRow(p, mx + 1, 62, mx + mw - 2, 3);
  bulbRow(p, mx + 1, 85, mx + mw - 2, 3, 1);
  for (let y = 65; y < 84; y += 3) {
    p.set(mx, y, C.gold);
    p.set(mx + mw - 1, y, C.ivory);
  }
  p.glow(120, 74, 70, 22, C.gold, 0.18, 3);
  // Kanopi + pintu bercahaya.
  p.rect(fx + 2, 86, fw - 4, 3, '#161b21');
  const dx = fx + 30;
  p.rect(dx - 2, 92, 32, 26, '#1d232b');
  p.ditherRect(dx, 94, 28, 24, C.gold, mix(C.gold, C.orange, 0.5), (_i, j) => (j - 94) / 30);
  p.rect(dx + 13, 94, 2, 24, '#7a5a26');
  // Kotak poster kiri-kanan (abstrak, tanpa judul film).
  for (const [px, top, bot] of [
    [fx + 8, C.magenta, C.purple],
    [fx + fw - 22, C.blue, C.teal],
  ] as const) {
    p.rect(px - 1, 93, 16, 22, C.goldDark);
    for (let y = 94; y < 114; y++) p.rect(px, y, 14, 1, mix(top, bot, (y - 94) / 20));
    p.disc(px + 7, 101, 3.2, mix(C.ivory, top, 0.25));
    p.rect(px + 3, 108, 8, 1, mix(C.ivory, bot, 0.4));
    p.rect(px + 4, 110, 6, 1, mix(C.ivory, bot, 0.55));
  }
  // Trotoar, jalan, cahaya tumpah dari pintu.
  p.rect(0, 118, 240, 8, '#2a313b');
  p.rect(0, 126, 240, 1, '#39424e');
  p.rect(0, 127, 240, 23, '#181d24');
  for (let x = 4; x < 240; x += 16) p.rect(x, 139, 8, 1, '#3e4957');
  p.glow(120, 120, 46, 9, C.gold, 0.55);
  // Lampu jalan.
  for (const lx of [34, 206]) {
    p.rect(lx, 88, 2, 30, '#39424e');
    p.rect(lx - 3, 86, 8, 3, '#39424e');
    p.rect(lx - 2, 89, 6, 1, C.gold);
    p.glow(lx + 1, 120, 22, 8, C.gold, 0.4);
    p.glow(lx + 1, 92, 12, 10, C.gold, 0.25, 3);
  }
  // Dua penonton di depan pintu: A oranye, B teal.
  tinyPerson(p, dx + 6, 109, C.orange);
  tinyPerson(p, dx + 17, 109, C.teal, '#2a1f1b');
  return p;
}

/** Penutup: nonton bareng di atap, layar gradasi logo + lampu gantung. 240 × 120. */
export function rooftop(): Pix {
  const p = new Pix(240, 120, C.bg);
  sky(p, 96, 41, 70, 0.9);
  skyline(p, 43, 92, 10, 30, '#1a2029', 0.16);
  // Layar.
  p.rect(66, 18, 108, 58, '#1d232b');
  for (let x = 68; x < 172; x++) for (let y = 20; y < 74; y++) p.ditherRect(x, y, 1, 1, along(LOGO, (x - 68) / 104), mix(along(LOGO, (x - 68) / 104), C.ink, 0.35), (y - 20) / 70);
  p.rect(84, 76, 2, 16, '#39424e');
  p.rect(154, 76, 2, 16, '#39424e');
  p.glow(120, 96, 90, 22, C.purple, 0.35);
  // Lampu gantung (lengkung).
  for (let x = 0; x < 240; x++) {
    const y = Math.round(8 + 6 * Math.sin((x / 240) * Math.PI * 2) ** 2);
    p.set(x, y, '#39424e');
    if (x % 8 === 4) p.set(x, y + 1, LOGO[(x >> 3) % 6]!);
  }
  // Lantai atap.
  p.rect(0, 92, 240, 28, '#262d37');
  p.rect(0, 92, 240, 2, '#39424e');
  for (let x = 0; x < 240; x += 20) p.rect(x, 94, 1, 26, '#222934');
  // Bangku + dua orang dari belakang.
  p.rect(96, 100, 48, 3, '#5a463d');
  p.rect(98, 103, 2, 6, '#3a2b26');
  p.rect(140, 103, 2, 6, '#3a2b26');
  p.art(106, 86, ['.hhhh.', 'hhhhhh', 'hhhhhh', '.hhhh.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'AAAAAA', 'AAAAAA', 'AAAAAA'], { h: '#3a2b26', a: C.orange, A: mix(C.orange, C.ink, 0.3) });
  p.art(124, 86, ['.hhhh.', 'hhhhhh', 'hhhhhh', '.hhhh.', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'BBBBBB', 'BBBBBB', 'BBBBBB'], { h: '#2a1f1b', b: C.teal, B: mix(C.teal, C.ink, 0.3) });
  p.rect(112, 96, 12, 2, mix(C.orange, C.teal, 0.5)); // gandengan tangan di bangku
  return p;
}

// ---------------------------------------------------------------------------------------------------------------
// Latar karakter (item `backdrop`). 48 × 60: satu piksel = satu sel avatar (22 × 28), avatar berdiri bawah-tengah.

export const BACKDROP_SIZE = { w: 48, h: 60 } as const;

function backdropBase(seed: number): Pix {
  const p = new Pix(BACKDROP_SIZE.w, BACKDROP_SIZE.h, C.bg);
  sky(p, 44, seed, 18);
  return p;
}

export const BACKDROPS: Record<string, () => Pix> = {
  'cinema-seats': () => {
    const p = new Pix(48, 60, '#1b2029');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 48; x++) p.ditherRect(x, y, 1, 1, '#1b2029', along(LOGO, x / 47), 0.42 - y / 40);
    p.rect(0, 16, 48, 1, '#2a313b');
    for (let row = 0; row < 5; row++) {
      const y = 26 + row * 7;
      const shade = mix(C.magenta, '#1b2029', 0.15 + row * 0.08);
      for (let x = -2 + (row % 2) * 3; x < 48; x += 7) {
        p.rect(x, y, 6, 5, shade);
        p.rect(x, y, 6, 1, mix(shade, C.ivory, 0.18));
        p.rect(x - 1, y + 2, 1, 4, '#3a1530');
      }
      p.rect(0, y + 5, 48, 2, '#141920');
    }
    return p;
  },
  'drive-in': () => {
    const p = backdropBase(53);
    p.rect(7, 6, 34, 22, '#1d232b');
    for (let x = 8; x < 40; x++) for (let y = 7; y < 27; y++) p.ditherRect(x, y, 1, 1, along(LOGO, (x - 8) / 32), mix(along(LOGO, (x - 8) / 32), C.ink, 0.4), (y - 7) / 26);
    p.rect(12, 28, 2, 16, '#39424e');
    p.rect(34, 28, 2, 16, '#39424e');
    p.rect(0, 44, 48, 16, '#1a1f26');
    p.glow(24, 44, 26, 6, C.purple, 0.4);
    for (const [cx, col] of [
      [-3, C.blue],
      [37, C.red],
    ] as const) {
      p.rect(cx, 46, 14, 5, mix(col, C.ink, 0.35));
      p.rect(cx + 3, 43, 8, 3, mix(col, C.ink, 0.5));
      p.rect(cx + 4, 44, 6, 1, mix(C.gold, C.ink, 0.4));
      p.rect(cx + 2, 51, 3, 2, C.ink);
      p.rect(cx + 9, 51, 3, 2, C.ink);
    }
    return p;
  },
  'neon-marquee': () => {
    const p = new Pix(48, 60, '#2a2d38');
    for (let y = 0; y < 60; y += 4) {
      p.rect(0, y, 48, 1, '#22252f');
      for (let x = (y / 4) % 2 ? 0 : 4; x < 48; x += 8) p.rect(x, y, 1, 4, '#22252f');
    }
    p.rect(4, 6, 40, 20, '#15191f');
    LOGO.forEach((c, i) => p.rect(7, 9 + i * 2.5, 34, 1, c));
    for (let x = 4; x < 44; x += 3) {
      p.set(x, 6, x % 6 ? C.ivory : C.gold);
      p.set(x + 1, 25, x % 6 ? C.gold : C.ivory);
    }
    p.glow(24, 16, 30, 16, C.magenta, 0.32, 3);
    p.rect(0, 48, 48, 12, '#262c35');
    p.rect(0, 48, 48, 1, '#39424e');
    return p;
  },
  'rooftop-screen': () => {
    const p = backdropBase(61);
    for (let x = 0; x < 48; x++) {
      const y = Math.round(5 + 4 * Math.sin((x / 48) * Math.PI) ** 2);
      p.set(x, y, '#39424e');
      if (x % 5 === 2) p.set(x, y + 1, LOGO[Math.floor(x / 5) % 6]!);
    }
    skyline(p, 67, 42, 6, 18, '#1a2029', 0.2);
    p.rect(30, 14, 16, 10, '#1d232b');
    for (let x = 31; x < 45; x++) p.rect(x, 15, 1, 8, mix(along(LOGO, (x - 31) / 14), C.ink, 0.2));
    p.rect(0, 42, 48, 18, '#262d37');
    p.rect(0, 42, 48, 1, '#39424e');
    p.glow(38, 42, 16, 6, C.purple, 0.35);
    return p;
  },
};
