/**
 * Bingkai dekorasi PFP (item `decoration`, frame2d): WebP animasi + versi diam (-still). 48 × 48 transparan,
 * lubang tengah radius 18 buat PFP. Ditampilkan 1,3× ukuran PFP (components/identity/AvatarWithDecoration.tsx).
 */
import { C, LOGO, Pix, along, mix, type Hex } from './lib';

export const FRAME_SIZE = 48;
export const FRAME_HOLE = 18;
const CX = 24;
const CY = 24;

function ring(p: Pix, r0: number, r1: number, color: (angle: number, r: number) => Hex | null) {
  for (let y = 0; y < FRAME_SIZE; y++)
    for (let x = 0; x < FRAME_SIZE; x++) {
      const dx = x + 0.5 - CX;
      const dy = y + 0.5 - CY;
      const r = Math.hypot(dx, dy);
      if (r < r0 || r > r1) continue;
      const a = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
      const c = color(a, r);
      if (c) p.set(x, y, c);
    }
}

const at = (a: number, r: number): [number, number] => [Math.floor(CX + Math.cos(a) * r), Math.floor(CY + Math.sin(a) * r)];

export interface FrameArt {
  frames: Pix[];
  delay: number;
  still: number;
}

export const DECORATIONS: Record<string, () => FrameArt> = {
  // Pita film melingkar, lubang sprocket jalan pelan.
  'film-strip': () => {
    const frames = Array.from({ length: 8 }, (_, f) => {
      const p = new Pix(FRAME_SIZE, FRAME_SIZE);
      const off = (f / 8) * ((Math.PI * 2) / 20);
      ring(p, 18.5, 23.5, (a, r) => {
        const k = ((((a - off) / (Math.PI * 2)) * 20) % 1 + 1) % 1;
        if ((r < 19.6 || r > 22.4) && k > 0.35 && k < 0.65) return C.ivory;
        if (r >= 19.6 && r <= 22.4) return mix(along(LOGO, a / (Math.PI * 2)), '#1b2129', 0.55);
        return '#1b2129';
      });
      p.outline(C.ink);
      return p;
    });
    return { frames, delay: 120, still: 0 };
  },
  // Popcorn tumpah di bawah, butir loncat-loncat + ember kecil.
  'popcorn-spill': () => {
    const kernels = [30, 45, 60, 75, 90, 105, 120, 135, 150, 98, 68].map((d, i) => ({ a: (d * Math.PI) / 180, r: i > 8 ? 23 : 21, i }));
    const frames = Array.from({ length: 6 }, (_, f) => {
      const p = new Pix(FRAME_SIZE, FRAME_SIZE);
      for (const k of kernels) {
        const hop = (k.i + f) % 6 === 0 ? -2 : (k.i + f) % 6 === 1 ? -1 : 0;
        const [x, y] = at(k.a, k.r);
        p.disc(x + 0.5, y + 0.5 + hop, 2, C.ivory);
        p.set(x, y + hop, C.gold);
        p.set(x + 1, y + 1 + hop, '#d9d2c3');
      }
      // Ember (garis merah-gading) di kanan bawah.
      p.art(34, 34, ['wrwrwrw', 'wrwrwrw', '.rwrwr.', '.rwrwr.', '..wrw..'], { w: C.ivory, r: C.red });
      p.art(34, 31, ['.wwyww.', 'wwwwwyw'], { w: C.ivory, y: C.gold });
      p.outline(C.ink);
      return p;
    });
    return { frames, delay: 140, still: 0 };
  },
  // Lampu marquee mengelilingi PFP, nyala kejar-kejaran.
  'marquee-lights': () => {
    const frames = Array.from({ length: 6 }, (_, f) => {
      const p = new Pix(FRAME_SIZE, FRAME_SIZE);
      ring(p, 19, 22.5, () => C.goldDark);
      for (let i = 0; i < 24; i++) {
        const [x, y] = at((i / 24) * Math.PI * 2, 21);
        const on = (i + f) % 3 === 0;
        p.rect(x, y, 2, 2, on ? C.ivory : (i + f) % 3 === 1 ? C.gold : mix(C.gold, C.ink, 0.45));
      }
      p.outline(C.ink);
      return p;
    });
    return { frames, delay: 160, still: 0 };
  },
  // Cahaya proyektor: halo ungu-teal yang napas pelan + proyektor kecil di kanan atas.
  'projector-glow': () => {
    const frames = Array.from({ length: 6 }, (_, f) => {
      const p = new Pix(FRAME_SIZE, FRAME_SIZE);
      const k = 0.55 + 0.25 * Math.sin((f / 6) * Math.PI * 2);
      ring(p, 18.2, 24, (a, r) => {
        const t = (1 - (r - 18.2) / 5.8) * k;
        const lvl = Math.round(t * 4);
        if (lvl <= 0) return null;
        return mix('#1b2129', along([C.purple, C.blue, C.teal, C.blue, C.purple], a / (Math.PI * 2)), lvl / 4);
      });
      p.art(34, 2, ['.kkkkk..', 'kgggggk.', 'kgwwgggk', 'kgwwgggk', 'kgggggk.', '.kkkkk..', '..k..k..'], { k: C.ink, g: '#39424e', w: C.ivory });
      return p;
    });
    return { frames, delay: 180, still: 1 };
  },
  // Item Set Duo: dua sobekan tiket di pojok, berkibar.
  'torn-ticket': () => {
    const frames = Array.from({ length: 4 }, (_, f) => {
      const p = new Pix(FRAME_SIZE, FRAME_SIZE);
      ring(p, 18.4, 20, (a) => along(LOGO, a / (Math.PI * 2)));
      const flutter = f === 1 ? -1 : f === 3 ? 1 : 0;
      const ticket = ['aaaaaaaaa', 'a.aaaaa.a', 'aaaaaaaaa', 'aawwwwwaa', 'aaaaaaaaa', 'a.a.a.a.a'];
      p.art(1, 3 + flutter, ticket, { a: C.orange, w: C.ivory });
      p.art(38, 37 - flutter, ticket.map((r) => r.split('').reverse().join('')).reverse(), { a: C.teal, w: C.ivory });
      p.outline(C.ink);
      return p;
    });
    return { frames, delay: 220, still: 0 };
  },
};
