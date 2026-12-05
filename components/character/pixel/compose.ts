import { ACCESSORIES, ARMS, BODY, colorKey, GRID_H, GRID_W, HAIR, HANDS, OUTFITS, POSES, WAVE, type ArmPose, type CellOp, type Layer } from './art';

/**
 * Nyusun avatar pixel dari loadout → grid kunci palet. Fungsi murni (dipakai SVG, canvas, headshot, dan tes).
 * Urutan: aura belakang → jubah → badan → outfit → pose → klip (tangan) → rambut / tudung → kepala miring → lengan
 * momen → wajah → tangan → aura depan → klip (geser badan) → garis luar.
 */

type Ns = (ch: string) => string;
const same: Ns = (ch) => ch;
/** Angka di gambar kostum → kunci warna khusus item itu. */
function nsFor(slug: string, colors: Readonly<Record<string, string>> | undefined): Ns {
  return colors ? (ch) => (ch in colors ? colorKey(slug, ch) : ch) : same;
}

export type Grid = (string | null)[][];
export const CLIPS = ['idle', 'walk', 'sit', 'wave'] as const;
export type Clip = (typeof CLIPS)[number];

export interface AvatarLook {
  hair?: string | null;
  outfit?: string | null;
  pose?: string | null;
  /** slug item per soket (head, face, back, handL, handR, feet, aura). */
  equipped?: Partial<Record<string, string | null | undefined>>;
}

/** Jumlah frame + durasi satu putaran (ms) per klip. */
export const CLIP_TIMING: Record<Clip, { frames: number; ms: number }> = {
  idle: { frames: 2, ms: 1600 },
  walk: { frames: 4, ms: 640 },
  sit: { frames: 2, ms: 2000 },
  wave: { frames: 2, ms: 560 },
};

const empty = (): Grid => Array.from({ length: GRID_H }, () => Array<string | null>(GRID_W).fill(null));

function paint(grid: Grid, layer: Layer, x0 = 0, ns: Ns = same) {
  layer.rows.forEach((row, dy) => {
    const y = layer.y0 + dy;
    if (y < 0 || y >= GRID_H) return;
    [...row].forEach((ch, dx) => {
      const x = x0 + dx;
      if (ch !== '.' && x >= 0 && x < GRID_W) grid[y]![x] = ns(ch);
    });
  });
}

function apply(grid: Grid, ops: readonly CellOp[], sleeve: string, sleeveShade: string) {
  for (const [x, y, k] of ops) {
    if (y < 0 || y >= GRID_H || x < 0 || x >= GRID_W) continue;
    grid[y]![x] = k === 'x' ? null : k === 'v' ? sleeve : k === 't' ? sleeveShade : k;
  }
}

function shiftDown(grid: Grid, fromRow: number, toRow: number, by: number) {
  for (let y = toRow; y >= fromRow; y--) {
    const target = y + by;
    if (target < GRID_H) grid[target] = [...grid[y]!];
  }
  for (let y = fromRow; y < fromRow + by; y++) grid[y] = Array<string | null>(GRID_W).fill(null);
}

const isSkin = (k: string | null | undefined) => k === 's' || k === 'S';

/** Nilai yang dikenal; selain itu pakai default (sama kayak pickEnumValue di Rive). */
export function resolveLook(look: AvatarLook) {
  const hair = look.hair && HAIR[look.hair] ? look.hair : 'default';
  const outfit = look.outfit && OUTFITS[look.outfit] ? look.outfit : 'default-outfit';
  const pose = look.pose && POSES[look.pose] ? look.pose : 'idle';
  const accessories = Object.values(look.equipped ?? {}).filter((s): s is string => !!s && !!ACCESSORIES[s]);
  return { hair, outfit, pose, accessories };
}

/** Tambahan buat momen berdua (B3): lengan + kepala miring ke arah partner (sel, 0..2). */
export interface MomentLook {
  arms?: ArmPose;
  lean?: number;
}

/** Geser baris kepala (sampai dagu, baris 12) ke kanan grid = ke arah partner. Leher tetap, jadi kebaca miring. */
function leanHead(grid: Grid, by: number) {
  for (let y = 0; y <= 12; y++) {
    const row = grid[y]!;
    grid[y] = [...Array<string | null>(by).fill(null), ...row.slice(0, GRID_W - by)];
  }
}

export function composeAvatar(look: AvatarLook, clip: Clip = 'idle', frame = 0, moment: MomentLook = {}): Grid {
  const { hair, outfit: outfitSlug, pose, accessories } = resolveLook(look);
  const arms = moment.arms && ARMS[moment.arms] ? moment.arms : 'down';
  const lean = Math.max(0, Math.min(2, Math.round(moment.lean ?? 0)));
  const posed = arms !== 'down' || lean > 0;
  const outfit = OUTFITS[outfitSlug]!;
  const ns = nsFor(outfitSlug, outfit.colors);
  const sleeve = ns(outfit.sleeve);
  const sleeveShade = ns(outfit.sleeveShade);
  const f = frame % CLIP_TIMING[clip].frames;
  const grid = empty();

  for (const slug of accessories) {
    const a = ACCESSORIES[slug]!;
    if (a.behind) paint(grid, f % 2 === 1 && a.alt ? a.alt : a.layer, a.x0, nsFor(slug, a.colors));
  }

  if (outfit.back) paint(grid, outfit.back, 0, ns);
  paint(grid, BODY);
  paint(grid, outfit.body, 0, ns);
  apply(grid, POSES[pose]!, sleeve, sleeveShade);
  if (clip === 'wave') apply(grid, WAVE[f]!, sleeve, sleeveShade);

  if (outfit.hood) paint(grid, outfit.hood, 0, ns);
  else paint(grid, HAIR[hair]!);

  if (lean) leanHead(grid, lean);
  // Lengan momen sebelum aksesori: tangan yang pindah bikin aksesori tangan otomatis disembunyikan (cek kulit di bawah).
  if (arms !== 'down') apply(grid, ARMS[arms], sleeve, sleeveShade);

  for (const slug of accessories) {
    const a = ACCESSORIES[slug]!;
    if (a.behind) continue;
    if (a.hand) {
      const [hx, hy] = HANDS[a.hand];
      if (!isSkin(grid[hy]?.[hx])) continue;
    }
    paint(grid, f % 2 === 1 && a.alt ? a.alt : a.layer, a.x0, nsFor(slug, a.colors));
  }

  if (clip === 'walk' && (f === 1 || f === 3)) {
    // Satu kaki diangkat 1 sel (frame 1 kaki kiri layar, frame 3 kaki kanan layar).
    const [xa, xb] = f === 1 ? [6, 9] : [12, 15];
    for (let y = 22; y <= 26; y++) for (let x = xa; x <= xb; x++) grid[y - 1]![x] = grid[y]![x] ?? null;
    for (let x = xa; x <= xb; x++) grid[26]![x] = null;
  }

  if (clip === 'sit') {
    // Badan turun 2 sel, paha kelihatan pendek dari depan, sepatu tetap di lantai.
    const shoes = [...grid[26]!];
    shiftDown(grid, 0, 21, 2);
    for (let x = 0; x < GRID_W; x++) {
      const thigh = (x >= 6 && x <= 9) || (x >= 12 && x <= 15);
      const shade = x === 9 || x === 15;
      grid[24]![x] = thigh ? ns(shade ? outfit.pantsShade : outfit.pants) : null;
      grid[25]![x] = thigh ? ns(shade ? outfit.pantsShade : outfit.pants) : null;
    }
    grid[26] = shoes;
  }

  // Napas dimatiin pas lagi pose momen: geser kepala bakal motong lengan yang naik ke atas bahu.
  if (f === 1 && !posed && (clip === 'idle' || clip === 'sit')) {
    // Napas: kepala (sampai dagu) turun 1 sel, leher ketutup dagu.
    shiftDown(grid, 0, clip === 'sit' ? 14 : 12, 1);
  }

  return outline(grid);
}

/** Sel kosong yang nempel (4 arah) ke sel berisi jadi garis luar. */
export function outline(grid: Grid): Grid {
  return grid.map((row, y) =>
    row.map((k, x) => {
      if (k) return k;
      const near = row[x - 1] || row[x + 1] || grid[y - 1]?.[x] || grid[y + 1]?.[x];
      return near && near !== 'outline' ? 'outline' : null;
    }),
  );
}

/** Kepala + bahu buat PFP: potongan persegi 16 × 16 dari grid. */
export const HEADSHOT = { x: 3, y: 1, size: 16 } as const;

export function headshotGrid(grid: Grid): Grid {
  return grid.slice(HEADSHOT.y, HEADSHOT.y + HEADSHOT.size).map((row) => row.slice(HEADSHOT.x, HEADSHOT.x + HEADSHOT.size));
}

/** Grid → kotak-kotak; sel sewarna berurutan di satu baris digabung. */
export function runs(grid: Grid): { x: number; y: number; w: number; key: string }[] {
  const out: { x: number; y: number; w: number; key: string }[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      if (!key) {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === key) w++;
      out.push({ x, y, w, key });
      x += w;
    }
  });
  return out;
}
