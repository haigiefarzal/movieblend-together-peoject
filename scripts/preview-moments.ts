/**
 * Dev: lembar kontak koreografi reveal (B3) → PNG. Satu baris = satu sel docs/moments.md, satu kolom = satu beat.
 * Buat ngecek tangan nempel pas (salaman, tos, gandengan) tanpa buka browser. `pnpm moments:preview <folder>`
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { GRID_H, GRID_W } from '../components/character/pixel/art';
import { composeAvatar, type AvatarLook } from '../components/character/pixel/compose';
import { avatarPalette } from '../components/character/pixel/palette';
import { activeFx, FLOOR, momentBeats, STAGE, type Actor, type Fx } from '../components/reveal/choreography';
import { MOMENT_TABLE, type MomentCell } from '../components/reveal/moments';
import { EARBUDS, FX_PALETTE, HEART, KERNEL, NOTE, REMOTE, SEAT, SEAT_SPACING, SPARK, SWEAT, TICKET, TUMBLEWEED, TWINKLE, DUST, zapCells, type SpriteRows } from '../components/reveal/sprites';

const SCALE = 5;
const COLS = 8;
const BG: [number, number, number] = [22, 27, 33];
const A_SIG = '#ED7524';
const B_SIG = '#198294';
const lookA: AvatarLook = { hair: 'curly', outfit: 'hoodie' };
const lookB: AvatarLook = { hair: 'bob', outfit: 'cardigan' };
const palA = avatarPalette({ signatureColor: A_SIG });
const palB = avatarPalette({ signatureColor: B_SIG, skinTone: '#A9714F' });
const fxPal: Record<string, string> = { ...FX_PALETTE, a: A_SIG, A: '#a5521a', c: B_SIG, C: '#115b67' };

const W = STAGE.w;
const H = STAGE.h;
const rgb = (hex: string) => [1, 3, 5].map((o) => Number.parseInt(hex.slice(o, o + 2), 16)) as [number, number, number];

function frame() {
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) buf.set(BG, i * 3);
  const put = (x: number, y: number, hex: string) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
    buf.set(rgb(hex), (yi * W + xi) * 3);
  };
  for (let x = 0; x < W; x++) put(x, FLOOR, '#3a4350');
  return { buf, put };
}

function drawActor(put: (x: number, y: number, c: string) => void, actor: Actor, look: AvatarLook, pal: Record<string, string>, flip: boolean) {
  const grid = composeAvatar({ ...look, pose: actor.pose ?? look.pose }, actor.clip === 'walk' ? 'idle' : actor.clip, 0, { arms: actor.arms, lean: actor.lean });
  grid.forEach((r, y) => r.forEach((k, x) => k && put(actor.x + (flip ? GRID_W - 1 - x : x), STAGE.top + y - (actor.hop ? 2 : 0), pal[k]!)));
}

function drawSprite(put: (x: number, y: number, c: string) => void, rows: SpriteRows, cx: number, cy: number, tint: Record<string, string> = {}) {
  const w = Math.max(...rows.map((r) => r.length));
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(cy - rows.length / 2);
  rows.forEach((line, y) => [...line].forEach((ch, x) => ch !== '.' && put(x0 + x, y0 + y, tint[ch] ?? fxPal[ch]!)));
}

function drawFx(put: (x: number, y: number, c: string) => void, f: Fx, layer: 'back' | 'front') {
  if ((f.kind === 'seats') !== (layer === 'back')) return;
  switch (f.kind) {
    case 'seats':
      return; // digambar per aktor (lihat bawah)
    case 'spark':
      return drawSprite(put, SPARK, f.x, f.y);
    case 'stars':
      for (const [dx, dy] of [[-14, 2], [13, -1], [-8, -4], [9, 4]]) drawSprite(put, TWINKLE, f.x + dx!, f.y + dy!);
      return;
    case 'kernels':
      for (let i = 0; i < (f.n ?? 4); i++) {
        const t = (i + 1) / ((f.n ?? 4) + 1);
        const x = f.x2 !== undefined ? f.x + (f.x2 - f.x) * t : f.x + (i - (f.n ?? 4) / 2) * 3;
        const y = f.x2 !== undefined ? f.y - Math.sin(t * Math.PI) * 6 : f.y - 4 - (i % 3) * 2;
        drawSprite(put, KERNEL, x, y);
      }
      return;
    case 'hearts':
      for (let i = 0; i < (f.n ?? 3); i++) drawSprite(put, HEART, f.x + (i - ((f.n ?? 3) - 1) / 2) * 8, f.y - 6 - (i % 2) * 4, { h: i % 2 ? B_SIG : A_SIG });
      return;
    case 'heart':
      return drawSprite(put, HEART, f.x, f.y, { h: '#E9462E' });
    case 'notes':
      for (let i = 0; i < (f.n ?? 3); i++) drawSprite(put, NOTE, f.x - 9 + i * 6, f.y - (i % 2) * 3);
      return;
    case 'dust':
      drawSprite(put, DUST, f.x - 8, f.y);
      return drawSprite(put, DUST, f.x + 8, f.y);
    case 'sweat':
      return drawSprite(put, SWEAT, f.x, f.y);
    case 'zap':
      for (const c of zapCells((f.x2 ?? f.x) - f.x)) put(f.x + c.x, f.y + c.y, '#E9B949');
      return;
    case 'tumbleweed':
      return drawSprite(put, TUMBLEWEED, W * 0.3, f.y);
    case 'remote':
      return drawSprite(put, REMOTE, f.x, f.drop ? f.y + 8 : f.y);
    case 'earbuds':
      return drawSprite(put, EARBUDS, f.x, f.y);
    case 'litter':
      for (const dx of [-15, -10, -6, -2, 3, 7, 11, 16, -19].slice(0, f.n ?? 9)) drawSprite(put, KERNEL, f.x + dx, f.y);
      return;
    case 'tickets':
      for (let i = 0; i < 10; i++) drawSprite(put, TICKET, (i * 7.3) % W, (i * 5.1) % 20 + 2, { x: ['#ED7524', '#A12A7B', '#198294', '#E9B949'][i % 4]! });
      return;
  }
}

async function sheet(cells: MomentCell[], file: string) {
  const rows = cells.length;
  const SW = (W + 2) * COLS;
  const SH = (H + 2) * rows;
  const out = Buffer.alloc(SW * SH * 3, 10);
  cells.forEach((cell, r) => {
    const beats = momentBeats(cell).slice(-COLS);
    beats.forEach((beat, c) => {
      const { buf, put } = frame();
      const fx = activeFx(momentBeats(cell), beat.at);
      const seats = fx.find((f) => f.kind === 'seats');
      if (seats) for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) drawSprite(put, SEAT, seats.x + k * SEAT_SPACING, seats.y);
      for (const f of fx) drawFx(put, f, 'back');
      const order = beat.front === 'b' ? (['a', 'b'] as const) : (['b', 'a'] as const);
      for (const who of order) drawActor(put, beat[who], who === 'a' ? lookA : lookB, who === 'a' ? palA : palB, who === 'b');
      for (const f of fx) drawFx(put, f, 'front');
      const ox = c * (W + 2) + 1;
      const oy = r * (H + 2) + 1;
      for (let y = 0; y < H; y++) buf.copy(out, ((oy + y) * SW + ox) * 3, y * W * 3, (y + 1) * W * 3);
    });
  });
  await sharp(out, { raw: { width: SW, height: SH, channels: 3 } }).resize(SW * SCALE, SH * SCALE, { kernel: 'nearest' }).png().toFile(file);
}

const dir = process.argv[2] ?? 'moments-preview';
await mkdir(dir, { recursive: true });
const all = Object.keys(MOMENT_TABLE) as MomentCell[];
await sheet(all.slice(0, 10), path.join(dir, 'moments-1.png'));
await sheet(all.slice(10), path.join(dir, 'moments-2.png'));
console.log(`moments ok → ${dir} (grid avatar ${GRID_W}×${GRID_H})`);
