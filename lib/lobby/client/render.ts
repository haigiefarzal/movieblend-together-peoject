import { drawGrid } from '@/components/character/pixel/canvas';
import { CLIP_TIMING, composeAvatar, type Clip } from '@/components/character/pixel/compose';
import { avatarPalette, INK } from '@/components/character/pixel/palette';
import type { LobbyWorld } from './engine';
import { flipped, toScreen, toTile, viewFor, type IsoView, type Point } from './iso';
import type { AvatarState, Emote } from './presence';
import { tileAt, type RoomMap, type RoomTheme, type TileKind } from './rooms';
import type { RosterEntry } from './types';

/**
 * Renderer kanvas Lobi (B7, Orang B tiruan/haigie). Semua digambar per piksel logis (`fillRect` 1 px, tanpa anti-alias)
 * lalu diperbesar bilangan bulat, jadi nyambung sama avatar pixel dan aset `pnpm art:build`. Desain ruang original.
 *
 * Lapisan: latar statis (lantai + dinding + hiasan dinding, digambar sekali per ruang) → elemen dinding bergerak
 * (lampu marquee, layar trailer) → properti lantai + avatar diurut kedalaman → gelembung emote + penanda diri.
 */

export const WALL = 64;
export const PAD = 8;
/** Kotak sentuh avatar (piksel logis, sekitar sprite 22 × 28). Di zoom 2 = 52 × 64 px CSS. */
const HIT = { left: 13, right: 13, up: 30, down: 4 };

interface Theme {
  floor: [string, string];
  wall: string;
  wallDark: string;
  wallTop: string;
  trim: readonly string[];
  seat: string;
  seatDark: string;
  seatBack: string;
}

/** Enam warna logo (docs/brand.md), buat garis hias & hiasan. */
const LOGO = ['#ED7524', '#E9462E', '#A12A7B', '#663698', '#2C5C8B', '#198294'] as const;
const IVORY = '#F0EFED';
const GREY = '#B7BBC2';

const THEMES: Record<RoomTheme, Theme> = {
  main: { floor: ['#2b333d', '#262d36'], wall: '#343d4a', wallDark: '#2c3440', wallTop: '#3e4858', trim: LOGO, seat: '#663698', seatDark: '#4d2873', seatBack: '#7a46b0' },
  trailer: { floor: ['#222a34', '#1e252e'], wall: '#1d232b', wallDark: '#191e25', wallTop: '#262e38', trim: ['#2C5C8B', '#198294'], seat: '#2C5C8B', seatDark: '#204568', seatBack: '#3a6fa3' },
  horror: { floor: ['#2b2029', '#251b24'], wall: '#2d1f2c', wallDark: '#261a25', wallTop: '#3a2838', trim: ['#A12A7B', '#E9462E'], seat: '#7a1f3d', seatDark: '#5a172d', seatBack: '#8f2a4c' },
  animation: { floor: ['#28323d', '#2d3844'], wall: '#2f3644', wallDark: '#283040', wallTop: '#3a4354', trim: LOGO, seat: '#ED7524', seatDark: '#b85a1b', seatBack: '#f08a45' },
};

export interface Scene {
  width: number;
  height: number;
  view: IsoView;
  map: RoomMap;
  background: HTMLCanvasElement;
  props: PropSprite[];
  /** Cache frame layar ruang trailer. */
  screens: Map<number, HTMLCanvasElement>;
}

interface PropSprite {
  tx: number;
  ty: number;
  kind: TileKind;
  canvas: HTMLCanvasElement;
  /** Posisi titik atas tile di dalam sprite. */
  ax: number;
  ay: number;
}

type Ctx = CanvasRenderingContext2D;

function canvasOf(w: number, h: number): { c: HTMLCanvasElement; ctx: Ctx } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

const px = (ctx: Ctx, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Belah ketupat iso piksel-tajam: titik atas (cx, top), lebar w, tinggi w/2. */
export function diamond(ctx: Ctx, cx: number, top: number, w: number, color: string) {
  const h = w / 2;
  ctx.fillStyle = color;
  for (let r = 0; r < h; r++) {
    const half = r < h / 2 ? (r + 1) * 2 : (h - r) * 2;
    ctx.fillRect(Math.round(cx - half), Math.round(top + r), half * 2, 1);
  }
}

/**
 * Balok iso di atas tile: titik atas tile (cx, top), jarak ke tepi tile `ins`, tinggi `h`. Sisi kiri lebih terang
 * (cahaya dari kiri atas), sisi kanan lebih gelap.
 */
function box(ctx: Ctx, cx: number, top: number, ins: number, h: number, c: { top: string; left: string; right: string }) {
  const fw = 32 - ins * 2;
  const cy = top + 8;
  const half = fw / 2;
  for (let i = 0; i < half; i++) {
    const yl = cy + Math.floor(i / 2);
    px(ctx, cx - half + i, yl - h, 1, h + 1, c.left);
    const yr = cy + Math.floor((half - 1 - i) / 2);
    px(ctx, cx + i, yr - h, 1, h + 1, c.right);
  }
  diamond(ctx, cx, cy - fw / 4 - h, fw, c.top);
}

/** Persegi di dinding kanan (u = jarak dari pojok atas ke kanan, v = tinggi dari lantai). Miring ikut dinding. */
function onRightWall(ctx: Ctx, T: Point, u: number, v: number, w: number, h: number, color: string) {
  for (let i = 0; i < w; i++) px(ctx, T.x + u + i, T.y + Math.floor((u + i) / 2) - v - h, 1, h, color);
}
function onLeftWall(ctx: Ctx, T: Point, u: number, v: number, w: number, h: number, color: string) {
  for (let i = 0; i < w; i++) px(ctx, T.x - u - i - 1, T.y + Math.floor((u + i) / 2) - v - h, 1, h, color);
}

const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Latar statis: dinding + hiasan dinding + lantai. */
function paintBackground(map: RoomMap, width: number, height: number, view: IsoView): HTMLCanvasElement {
  const th = THEMES[map.theme];
  const { c, ctx } = canvasOf(width, height);
  const T = toScreen({ x: 0, y: 0 }, view);
  const lenR = map.cols * 16; // panjang dinding kanan (px horizontal)
  const lenL = map.rows * 16;

  // Dinding.
  onRightWall(ctx, T, 0, 0, lenR, WALL, th.wall);
  onLeftWall(ctx, T, 0, 0, lenL, WALL, th.wallDark);
  // Panel vertikal tipis tiap 2 tile.
  for (let u = 32; u < lenR; u += 32) onRightWall(ctx, T, u, 4, 1, WALL - 10, th.wallDark);
  for (let u = 32; u < lenL; u += 32) onLeftWall(ctx, T, u, 4, 1, WALL - 10, th.wall);
  // Lis atas + garis hias warna tema di bawahnya.
  onRightWall(ctx, T, 0, WALL - 3, lenR, 3, th.wallTop);
  onLeftWall(ctx, T, 0, WALL - 3, lenL, 3, th.wallTop);
  for (let u = 0; u < lenR; u++) onRightWall(ctx, T, u, WALL - 5, 1, 2, th.trim[Math.floor((u / lenR) * th.trim.length)]!);
  for (let u = 0; u < lenL; u++) onLeftWall(ctx, T, u, WALL - 5, 1, 2, th.trim[Math.floor((u / lenL) * th.trim.length)]!);
  // Plint bawah.
  onRightWall(ctx, T, 0, 0, lenR, 3, INK);
  onLeftWall(ctx, T, 0, 0, lenL, 3, INK);

  wallArt(ctx, map.theme, T, lenR, lenL);

  // Lantai kotak-kotak.
  for (let y = 0; y < map.rows; y++)
    for (let x = 0; x < map.cols; x++) {
      const s = toScreen({ x, y }, view);
      diamond(ctx, s.x, s.y, 32, th.floor[(x + y) % 2]!);
    }
  floorArt(ctx, map, view);
  return c;
}

function frame(ctx: Ctx, wall: 'r' | 'l', T: Point, u: number, v: number, w: number, h: number, border: string) {
  const f = wall === 'r' ? onRightWall : onLeftWall;
  f(ctx, T, u - 2, v - 2, w + 4, h + 4, border);
  f(ctx, T, u - 1, v - 1, w + 2, h + 2, INK);
}

/** Hiasan dinding per tema (semua original, bentuk abstrak). */
function wallArt(ctx: Ctx, theme: RoomTheme, T: Point, lenR: number, lenL: number) {
  if (theme === 'main') {
    // Tiga poster abstrak di dinding kanan: pita warna logo + bentuk piksel (tiket, bintang, gulungan).
    [40, 104, 168].forEach((u, i) => {
      if (u + 34 > lenR) return;
      frame(ctx, 'r', T, u, 14, 30, 34, '#d9a441');
      for (let k = 0; k < 34; k++) onRightWall(ctx, T, u, 14 + k, 30, 1, LOGO[(Math.floor(k / 6) + i * 2) % 6]!);
      // Ikon tengah (gading).
      const icons = [
        ['.XXXXX.', 'XX.X.XX', '.XXXXX.'], // tiket
        ['...X...', '.XXXXX.', '..XXX..', '.X...X.'], // bintang
        ['.XXX.', 'X.X.X', 'XXXXX', 'X.X.X', '.XXX.'], // gulungan
      ][i]!;
      icons.forEach((row, r) => [...row].forEach((ch, x) => ch === 'X' && onRightWall(ctx, T, u + 12 + x, 30 - r, 1, 1, IVORY)));
    });
    // Papan "Now Showing" tanpa teks di dinding kiri: kotak bingkai lampu + 3 baris kosong ala papan huruf.
    frame(ctx, 'l', T, 56, 18, 80, 28, '#d9a441');
    onLeftWall(ctx, T, 56, 18, 80, 28, '#1a1f26');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 64; k += 6) onLeftWall(ctx, T, 64 + k, 24 + r * 8, 4, 3, r === 1 ? GREY : '#5b6370');
  } else if (theme === 'trailer') {
    // Layar besar di dinding kanan (isi digambar dinamis). Bingkai + tirai samping.
    frame(ctx, 'r', T, 28, 12, Math.min(150, lenR - 56), 40, '#3a4250');
    for (const [u, w] of [[18, 8], [Math.min(150, lenR - 56) + 32, 8]] as const) {
      for (let k = 0; k < w; k++) onRightWall(ctx, T, u + k, 6, 1, 52, k % 2 ? '#7a1f3d' : '#8f2a4c');
    }
    // Panel peredam di dinding kiri.
    for (let u = 16; u + 18 < lenL; u += 28) onLeftWall(ctx, T, u, 10, 18, 40, '#232a34');
  } else if (theme === 'horror') {
    // Kertas dinding bergaris + dua bingkai potret kosong dengan sepasang mata.
    for (let u = 0; u < lenR; u += 8) onRightWall(ctx, T, u, 4, 3, WALL - 10, '#33202f');
    for (let u = 0; u < lenL; u += 8) onLeftWall(ctx, T, u, 4, 3, WALL - 10, '#2a1a28');
    for (const [wall, u] of [['r', 60], ['r', 150], ['l', 90]] as const) {
      frame(ctx, wall, T, u, 18, 22, 28, '#6b5a3a');
      (wall === 'r' ? onRightWall : onLeftWall)(ctx, T, u, 18, 22, 28, '#140f15');
    }
  } else {
    // Animasi: cipratan cat warna logo + rak toples cat.
    for (let i = 0; i < 26; i++) {
      const right = i % 2 === 0;
      const len = right ? lenR : lenL;
      const u = Math.floor(hash(i, 3) * (len - 16)) + 4;
      const v = Math.floor(hash(i, 7) * 34) + 10;
      const size = 2 + Math.floor(hash(i, 11) * 4);
      const color = LOGO[i % 6]!;
      for (let k = 0; k < size; k++) (right ? onRightWall : onLeftWall)(ctx, T, u + k, v + (k % 2), 1, size - Math.abs(k - size / 2), color);
    }
    onLeftWall(ctx, T, 40, 26, 64, 2, '#9c6b3f');
    for (let k = 0; k < 7; k++) onLeftWall(ctx, T, 44 + k * 8, 28, 5, 6, LOGO[k % 6]!);
  }
}

/** Hiasan lantai: karpet antre di lobi utama, lorong di ruang trailer. */
function floorArt(ctx: Ctx, map: RoomMap, view: IsoView) {
  const runner = (x0: number, y0: number, x1: number, y1: number, a: string, b: string) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (map.tiles[y]?.[x] !== 'floor') continue;
        const s = toScreen({ x, y }, view);
        diamond(ctx, s.x, s.y + 2, 28, (x + y) % 2 ? a : b);
      }
  };
  if (map.theme === 'main') runner(1, 4, 5, 9, '#5a2346', '#4f1f3e');
  if (map.theme === 'trailer') runner(5, 0, 6, 10, '#2f2532', '#2a2130');
  if (map.theme === 'horror') runner(6, 5, 7, 11, '#3d1f2c', '#361b27');
}

/** Sprite properti per tile (digambar sekali per ruang). */
function propSprite(map: RoomMap, tx: number, ty: number, kind: TileKind): PropSprite | null {
  const th = THEMES[map.theme];
  const W = 56;
  const H = 72;
  const ax = 20;
  const ay = 52;
  const { c, ctx } = canvasOf(W, H);
  const at = (dx: number, dy: number) => ({ x: ax + (dx - dy) * 16, y: ay + (dx + dy) * 8 });
  const next = (dx: number, dy: number) => map.tiles[ty + dy]?.[tx + dx];
  switch (kind) {
    case 'seat': {
      const color = map.theme === 'animation' ? LOGO[(tx * 3 + ty) % 6]! : th.seat;
      const dark = map.theme === 'animation' ? INK : th.seatDark;
      if (map.theme === 'animation') {
        // Bantal duduk bulat.
        box(ctx, ax, ay, 7, 4, { top: color, left: color, right: dark });
      } else {
        box(ctx, ax, ay, 5, 5, { top: color, left: color, right: dark });
        // Sandaran di sisi belakang-kiri (n).
        for (let i = 0; i < 11; i++) px(ctx, ax - 11 + i, ay + 1 + Math.floor((11 - i) / 2) - 13, 1, 10, th.seatBack);
        for (let i = 0; i < 11; i++) px(ctx, ax + i, ay + 2 + Math.floor(i / 2) - 13, 1, 9, th.seatBack);
        // Tepi atas sandaran lebih gelap biar kebaca bentuknya.
        for (let i = 0; i < 11; i++) px(ctx, ax - 11 + i, ay + 1 + Math.floor((11 - i) / 2) - 13, 1, 1, mixDark(th.seatBack));
        for (let i = 0; i < 11; i++) px(ctx, ax + i, ay + 2 + Math.floor(i / 2) - 13, 1, 1, mixDark(th.seatBack));
      }
      break;
    }
    case 'counter': {
      box(ctx, ax, ay, 1, 14, { top: IVORY, left: '#E9462E', right: '#b8341f' });
      // Garis merah-putih di depan.
      for (let i = 0; i < 15; i += 4) for (let k = 0; k < 2; k++) px(ctx, ax - 15 + i + k, ay + 1 + Math.floor((i + k) / 2) - 13, 1, 12, IVORY);
      if (tx === 1) {
        // Mesin popcorn kaca di atas konter.
        box(ctx, ax, ay - 14, 7, 12, { top: '#d9a441', left: '#9fb8c9', right: '#7d97a8' });
        for (let i = 0; i < 14; i++) px(ctx, ax - 7 + Math.floor(hash(i, tx) * 14), ay - 16 - Math.floor(hash(tx, i) * 8), 1, 1, '#F5D27A');
      }
      break;
    }
    case 'booth':
      box(ctx, ax, ay, 2, 26, { top: '#d9a441', left: '#198294', right: '#126170' });
      px(ctx, ax - 11, ay - 14, 8, 6, '#9fd5d9');
      px(ctx, ax - 11, ay - 14, 8, 1, INK);
      break;
    case 'plant':
      box(ctx, ax, ay, 9, 7, { top: '#3a2b26', left: '#9c5b2e', right: '#7a4423' });
      for (let i = 0; i < 26; i++) {
        const dx = Math.round((hash(i, tx + ty) - 0.5) * 16);
        const dy = Math.round(hash(ty, i) * 16);
        px(ctx, ax + dx - 1, ay - 8 - dy, 3, 2, i % 3 ? '#3f7d5a' : '#5fa577');
      }
      break;
    case 'lamp': {
      // Tempat lilin: tiang + piring + lilin (nyala digambar dinamis).
      px(ctx, ax - 1, ay - 16, 2, 22, '#6b5a3a');
      px(ctx, ax - 5, ay + 5, 10, 2, '#6b5a3a');
      px(ctx, ax - 4, ay - 17, 8, 1, '#8a7650');
      for (const dx of [-3, 0, 3]) px(ctx, ax + dx - 1, ay - 23 + Math.abs(dx), 2, 6 - Math.abs(dx) / 2, IVORY);
      break;
    }
    case 'easel': {
      for (let i = 0; i < 24; i++) {
        px(ctx, ax - 6 + Math.floor(i / 4), ay + 4 - i, 1, 1, '#9c6b3f');
        px(ctx, ax + 6 - Math.floor(i / 4), ay + 4 - i, 1, 1, '#9c6b3f');
      }
      px(ctx, ax - 8, ay - 24, 16, 12, IVORY);
      for (let k = 0; k < 4; k++) px(ctx, ax - 7 + k * 4, ay - 22 + (k % 2) * 3, 3, 5, LOGO[(tx + ty + k) % 6]!);
      px(ctx, ax - 9, ay - 12, 18, 2, '#9c6b3f');
      break;
    }
    case 'rope': {
      // Tiang emas + tali beludru ke tetangga R (x+1).
      const post = (p: Point) => {
        px(ctx, p.x - 1, p.y - 2, 3, 12, '#d9a441');
        px(ctx, p.x - 2, p.y + 8, 5, 2, '#b8862f');
        px(ctx, p.x - 1, p.y - 4, 3, 2, '#f1c766');
      };
      const self = { x: ax, y: ay + 8 - 6 };
      if (next(1, 0) === 'rope') {
        const other = at(1, 0);
        const ox = other.x;
        const oy = other.y + 8 - 6;
        for (let i = 0; i <= ox - self.x; i++) {
          const t = i / (ox - self.x);
          const sag = Math.round(Math.sin(t * Math.PI) * 4);
          px(ctx, self.x + i, self.y + (oy - self.y) * t + sag, 1, 2, '#A12A7B');
        }
      }
      post(self);
      break;
    }
    default:
      return null;
  }
  return { tx, ty, kind, canvas: c, ax, ay };
}

const mixDark = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.7);
  return `rgb(${f((n >> 16) & 255)} ${f((n >> 8) & 255)} ${f(n & 255)})`;
};

/** Bikin semua yang statis buat satu ruang. Cuma di browser. */
export function buildScene(map: RoomMap): Scene {
  const { width, height, view } = viewFor(map.cols, map.rows, WALL, PAD);
  const props: PropSprite[] = [];
  for (let y = 0; y < map.rows; y++)
    for (let x = 0; x < map.cols; x++) {
      const k = map.tiles[y]![x]!;
      if (k === 'floor') continue;
      const s = propSprite(map, x, y, k);
      if (s) props.push(s);
    }
  return { width, height, view, map, background: paintBackground(map, width, height, view), props, screens: new Map() };
}

/* ---------------- Avatar ---------------- */

/** Cache sprite avatar per (anggota, klip, frame, balik). Dibuang kalau tampilan anggota berubah. */
export class SpriteCache {
  private byUser = new Map<string, { sig: string; sprites: Map<string, HTMLCanvasElement> }>();

  get(member: RosterEntry, clip: Clip, frame: number, flip: boolean): HTMLCanvasElement {
    const sig = JSON.stringify([member.avatar.hair, member.avatar.outfit, member.avatar.pose, member.avatar.equipped, member.avatar.skinTone, member.signatureColor]);
    let entry = this.byUser.get(member.userId);
    if (!entry || entry.sig !== sig) {
      entry = { sig, sprites: new Map() };
      this.byUser.set(member.userId, entry);
    }
    const key = `${clip}:${frame}:${flip ? 1 : 0}`;
    let c = entry.sprites.get(key);
    if (!c) {
      const grid = composeAvatar({ hair: member.avatar.hair, outfit: member.avatar.outfit, pose: member.avatar.pose, equipped: member.avatar.equipped }, clip, frame);
      const out = canvasOf(grid[0]!.length, grid.length);
      drawGrid(out.ctx, grid, avatarPalette({ skinTone: member.avatar.skinTone, signatureColor: member.signatureColor }), 0, 0, 1, flip);
      c = out.c;
      entry.sprites.set(key, c);
    }
    return c;
  }

  prune(keep: ReadonlySet<string>) {
    for (const id of this.byUser.keys()) if (!keep.has(id)) this.byUser.delete(id);
  }
}

/** Frame klip di waktu `now` (reduced motion = frame 0, kecuali jalan). */
export function frameOf(clip: Clip, now: number, reduced: boolean): number {
  if (reduced && clip !== 'walk') return 0;
  const t = CLIP_TIMING[clip];
  return Math.floor((now % t.ms) / (t.ms / t.frames));
}

/** Ikon emote 9 × 7 (X = tinta, o = aksen). */
export const EMOTE_ICON: Record<Emote, string[]> = {
  wave: ['..X.X.X..', '..X.X.X.X', '..XXXXXX.', 'X.XXXXXX.', '.XXXXXXX.', '..XXXXX..', '...XXX...'],
  'high-five': ['o...X...o', '.o.XXX.o.', '...XXX...', '.XXXXXXX.', '...XXX...', '.o.XXX.o.', 'o.......o'],
  popcorn: ['.o.o.o.o.', 'ooooooooo', '.XoXoXoX.', '.XoXoXoX.', '.XoXoXoX.', '..XoXoX..', '..XXXXX..'],
  sit: ['.XXXXX...', '.X...X...', '.X...X...', '.XXXXXXX.', '.X.....X.', '.X.....X.', '.X.....X.'],
};

function emoteBubble(ctx: Ctx, x: number, y: number, kind: Emote, accent: string) {
  // Gelembung 13 × 11 + ekor, titik (x, y) = ujung ekor.
  const bx = x - 6;
  const by = y - 13;
  px(ctx, bx, by, 13, 11, INK);
  px(ctx, bx + 1, by + 1, 11, 9, IVORY);
  px(ctx, x - 1, y - 3, 3, 2, INK);
  px(ctx, x, y - 3, 1, 2, IVORY);
  EMOTE_ICON[kind].forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === 'X') px(ctx, bx + 2 + c, by + 2 + r, 1, 1, INK);
      else if (ch === 'o') px(ctx, bx + 2 + c, by + 2 + r, 1, 1, accent);
    }),
  );
}

/** Kotak sentuh avatar di koordinat logis. */
export function avatarBox(view: IsoView, a: Pick<AvatarState, 'x' | 'y'>) {
  const s = toScreen(a, view);
  return { x0: s.x - HIT.left, x1: s.x + HIT.right, y0: s.y - HIT.up, y1: s.y + HIT.down, sx: s.x, sy: s.y };
}

/** Siapa yang kena tap di titik logis (paling depan duluan), atau tile lantai. */
export function pick(world: LobbyWorld, view: IsoView, p: Point): { userId: string } | { tile: Point } {
  const order = world.sorted();
  for (let i = order.length - 1; i >= 0; i--) {
    const b = avatarBox(view, order[i]!);
    if (p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1) return { userId: order[i]!.userId };
  }
  return { tile: toTile(p, view) };
}

export interface DrawOptions {
  now: number;
  reduced: boolean;
  /** Avatar yang lagi dibuka kartunya (dikasih cincin). */
  selected: string | null;
  sprites: SpriteCache;
}

/** Gambar satu frame ke ctx yang udah di-transform (1 unit = 1 piksel logis). */
export function drawFrame(ctx: Ctx, scene: Scene, world: LobbyWorld, o: DrawOptions) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene.background, 0, 0);
  dynamicWalls(ctx, scene, o);

  type Item = { depth: number; order: number; draw: () => void };
  const items: Item[] = [];
  for (const p of scene.props) {
    const s = toScreen({ x: p.tx, y: p.ty }, scene.view);
    items.push({
      depth: p.tx + p.ty + 1,
      order: 0,
      draw: () => {
        ctx.drawImage(p.canvas, s.x - p.ax, s.y - p.ay);
        if (p.kind === 'lamp') flame(ctx, s.x, s.y, o);
      },
    });
  }
  for (const a of world.sorted()) {
    const member = world.members.get(a.userId);
    if (!member) continue;
    items.push({ depth: a.x + a.y, order: 1, draw: () => drawAvatar(ctx, scene, world, a, member, o) });
  }
  items.sort((p, q) => p.depth - q.depth || p.order - q.order);
  for (const it of items) it.draw();
}

function drawAvatar(ctx: Ctx, scene: Scene, world: LobbyWorld, a: AvatarState, member: RosterEntry, o: DrawOptions) {
  const s = toScreen(a, scene.view);
  const sx = Math.round(s.x);
  const sy = Math.round(s.y);
  const clip = world.clipOf(a, o.now);
  const isSelf = a.userId === world.self;
  const sig = member.signatureColor ?? '#ED7524';
  // Bayangan (atau cincin kalau dipilih / diri sendiri).
  const ring = a.userId === o.selected ? IVORY : isSelf ? sig : null;
  ctx.fillStyle = 'rgb(0 0 0 / 0.35)';
  ctx.fillRect(sx - 7, sy - 1, 14, 3);
  ctx.fillRect(sx - 5, sy - 2, 10, 5);
  if (ring) {
    for (const [dx, dy, w] of [[-8, -2, 4], [4, -2, 4], [-10, -1, 2], [8, -1, 2], [-10, 1, 2], [8, 1, 2], [-8, 2, 4], [4, 2, 4]] as const) px(ctx, sx + dx, sy + dy, w, 1, ring);
  }
  const sprite = o.sprites.get(member, clip, frameOf(clip, o.now, o.reduced), flipped(a.facing));
  // Duduk di kursi = naik setinggi dudukan.
  const lift = clip === 'sit' && tileAt(scene.map, a.x, a.y) === 'seat' ? 4 : 0;
  ctx.drawImage(sprite, sx - 11, sy - 26 - lift);
  const headY = sy - 28 - lift;
  if (a.emote && a.emote.until > o.now) emoteBubble(ctx, sx, headY - 1, a.emote.kind, sig);
  else if (isSelf) {
    // Penanda "kamu": segitiga kecil di atas kepala, naik turun pelan (diam kalau reduced motion).
    const bob = o.reduced ? 0 : Math.round(Math.sin(o.now / 320));
    const y = headY - 6 + bob;
    px(ctx, sx - 3, y, 7, 1, INK);
    px(ctx, sx - 3, y + 1, 7, 1, sig);
    px(ctx, sx - 2, y + 2, 5, 1, sig);
    px(ctx, sx - 1, y + 3, 3, 1, sig);
    px(ctx, sx, y + 4, 1, 1, INK);
  }
}

/** Elemen dinding yang bergerak: lampu marquee (lobi), isi layar (trailer). */
function dynamicWalls(ctx: Ctx, scene: Scene, o: DrawOptions) {
  const T = toScreen({ x: 0, y: 0 }, scene.view);
  const theme = scene.map.theme;
  if (theme === 'main') {
    const lenR = scene.map.cols * 16;
    const lenL = scene.map.rows * 16;
    const step = o.reduced ? 0 : Math.floor(o.now / 420) % 3;
    let i = 0;
    for (let u = 4; u < lenR - 2; u += 6, i++) onRightWall(ctx, T, u, WALL - 9, 2, 2, (i + step) % 3 === 0 ? '#F5C26B' : '#6b5636');
    i = 0;
    for (let u = 4; u < lenL - 2; u += 6, i++) onLeftWall(ctx, T, u, WALL - 9, 2, 2, (i + step) % 3 === 0 ? '#F5C26B' : '#6b5636');
  } else if (theme === 'trailer') {
    // Layar: pita warna logo yang geser pelan (diam pas reduced motion). Di-cache per langkah biar murah tiap frame.
    const step = o.reduced ? 0 : Math.floor(o.now / 200) % SCREEN_STEPS;
    let c = scene.screens.get(step);
    if (!c) {
      c = screenFrame(scene, step);
      scene.screens.set(step, c);
    }
    ctx.drawImage(c, T.x + 28, T.y - 52);
  }
}

const SCREEN_STEPS = 36;

function screenFrame(scene: Scene, step: number): HTMLCanvasElement {
  const w = Math.min(150, scene.map.cols * 16 - 56);
  const { c, ctx } = canvasOf(w, Math.ceil(w / 2) + 54);
  // Titik (0, 0) canvas = (T.x + 28, T.y - 52) di scene, jadi pojok atas dinding versi lokal = (-28, 52).
  const T = { x: -28, y: 52 };
  const shift = step / SCREEN_STEPS;
  for (let k = 0; k < w; k++) {
    const t = (k / w + shift) % 1;
    onRightWall(ctx, T, 28 + k, 12, 1, 40, LOGO[Math.floor(t * LOGO.length)]!);
  }
  // Garis scan gelap tiap 4 px biar kebaca "layar".
  for (let v = 13; v < 52; v += 4) onRightWall(ctx, T, 28, v, w, 1, 'rgb(17 21 26 / 0.35)');
  return c;
}

function flame(ctx: Ctx, x: number, y: number, o: DrawOptions) {
  const f = o.reduced ? 0 : Math.floor(o.now / 180) % 3;
  ctx.fillStyle = 'rgb(237 117 36 / 0.16)';
  ctx.fillRect(x - 10, y - 32, 20, 14);
  for (const dx of [-3, 0, 3]) {
    const top = y - 26 + Math.abs(dx) - ((f + dx + 3) % 2);
    px(ctx, x + dx - 1, top, 2, 2, '#ED7524');
    px(ctx, x + dx, top - 1, 1, 1, '#F5C26B');
  }
}

/** Ada animasi dinding (butuh tick walau semua diam)? */
export const animatedWalls = (theme: RoomTheme) => theme !== 'animation';
/** Interval tick buat animasi santai (idle, lampu) kalau nggak ada yang jalan. */
export const IDLE_TICK_MS = 200;
