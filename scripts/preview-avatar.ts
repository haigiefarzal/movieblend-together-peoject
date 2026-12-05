/** Dev: lembar kontak avatar pixel (semua rambut × outfit × pose × klip) → PNG. `pnpm avatar:preview <folder>` */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { HAIR, OUTFITS, POSES, ACCESSORIES, GRID_W, GRID_H } from '../components/character/pixel/art';
import { CLIPS, CLIP_TIMING, composeAvatar, type AvatarLook, type Clip } from '../components/character/pixel/compose';
import { FILM_ACCESSORIES, FILM_OUTFITS } from '../components/character/pixel/film';
import { avatarPalette } from '../components/character/pixel/palette';

const SCALE = 8;
const BG = [33, 40, 48];

function render(look: AvatarLook, clip: Clip, frame: number, sig?: string) {
  const grid = composeAvatar(look, clip, frame);
  const pal = avatarPalette({ signatureColor: sig });
  const buf = Buffer.alloc(GRID_W * GRID_H * 3);
  grid.forEach((row, y) =>
    row.forEach((k, x) => {
      const i = (y * GRID_W + x) * 3;
      const hex = k ? pal[k] : null;
      const c = hex ? [1, 3, 5].map((o) => Number.parseInt(hex.slice(o, o + 2), 16)) : BG;
      buf[i] = c[0]!;
      buf[i + 1] = c[1]!;
      buf[i + 2] = c[2]!;
    }),
  );
  return buf;
}

async function sheet(cells: { look: AvatarLook; clip: Clip; frame: number; sig?: string }[], cols: number, file: string) {
  const rows = Math.ceil(cells.length / cols);
  const W = (GRID_W + 2) * cols;
  const H = (GRID_H + 2) * rows;
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < out.length; i += 3) out.set(BG, i);
  cells.forEach((c, n) => {
    const img = render(c.look, c.clip, c.frame, c.sig);
    const ox = (n % cols) * (GRID_W + 2) + 1;
    const oy = Math.floor(n / cols) * (GRID_H + 2) + 1;
    for (let y = 0; y < GRID_H; y++) img.copy(out, ((oy + y) * W + ox) * 3, y * GRID_W * 3, (y + 1) * GRID_W * 3);
  });
  await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .resize(W * SCALE, H * SCALE, { kernel: 'nearest' })
    .png()
    .toFile(file);
}

const dir = process.argv[2] ?? 'avatar-preview';
await mkdir(dir, { recursive: true });
const sigs = ['#ED7524', '#198294', '#A12A7B', '#E9B949', '#2C5C8B', '#7FB069'];
await sheet(
  Object.keys(HAIR).flatMap((hair, i) => Object.keys(OUTFITS).map((outfit) => ({ look: { hair, outfit }, clip: 'idle' as Clip, frame: 0, sig: sigs[i] }))),
  Object.keys(OUTFITS).length,
  path.join(dir, 'hair-outfit.png'),
);
await sheet(
  CLIPS.flatMap((clip) => Array.from({ length: 4 }, (_, f) => ({ look: { hair: 'bob', outfit: 'hoodie' }, clip, frame: f % CLIP_TIMING[clip].frames }))),
  4,
  path.join(dir, 'clips.png'),
);
await sheet(
  [
    ...Object.keys(POSES).map((pose) => ({ look: { hair: 'curly', outfit: 'cardigan', pose }, clip: 'idle' as Clip, frame: 0 })),
    ...Object.keys(ACCESSORIES).map((a) => ({ look: { hair: 'default', outfit: 'turtleneck', equipped: { x: a } }, clip: 'idle' as Clip, frame: 0, sig: '#198294' })),
  ],
  4,
  path.join(dir, 'poses-accessories.png'),
);
// Koleksi kostum film: tiap kostum di 4 keadaan (diam, jalan, duduk, dadah) + aksesori film di atas kostumnya.
const filmAccessory: Record<string, { outfit: string; socket: string }> = {
  'soap-bar-fight-club': { outfit: 'tyler-durden-fight-club', socket: 'handR' },
  'olive-glasses-little-miss-sunshine': { outfit: 'olive-hoover-little-miss-sunshine', socket: 'face' },
  'wonder-tiara-justice-league': { outfit: 'wonder-woman-justice-league', socket: 'head' },
  // Aksesori tangan cuma muncul di tangan kulit: kostum bersarung tangan (Iron Man, Batman) nyembunyiin palunya.
  'thor-hammer-avengers': { outfit: 'turtleneck', socket: 'handR' },
  'alex-bowler-a-clockwork-orange': { outfit: 'alex-delarge-a-clockwork-orange', socket: 'head' },
  'zissou-beanie-the-life-aquatic': { outfit: 'steve-zissou-the-life-aquatic', socket: 'head' },
  'holly-sunglasses-breakfast-at-tiffanys': { outfit: 'holly-golightly-breakfast-at-tiffanys', socket: 'face' },
  'neo-sunglasses-the-matrix': { outfit: 'neo-the-matrix', socket: 'face' },
  'beatrix-katana-kill-bill': { outfit: 'beatrix-kiddo-kill-bill', socket: 'back' },
  'jack-axe-the-shining': { outfit: 'jack-torrance-the-shining', socket: 'handR' },
};
await sheet(
  [
    ...Object.keys(FILM_OUTFITS).flatMap((outfit) =>
      (['idle', 'walk', 'sit', 'wave'] as const).map((clip) => ({ look: { hair: 'bob', outfit }, clip, frame: clip === 'walk' ? 1 : 0 })),
    ),
    ...Object.keys(FILM_ACCESSORIES).map((a) => ({
      look: { hair: 'long', outfit: filmAccessory[a]?.outfit ?? 'turtleneck', equipped: { [filmAccessory[a]?.socket ?? 'x']: a } },
      clip: 'idle' as Clip,
      frame: 0,
    })),
  ],
  4,
  path.join(dir, 'film.png'),
);
console.log(`ok → ${dir}`);
