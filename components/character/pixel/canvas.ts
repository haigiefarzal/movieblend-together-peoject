import { GRID_H, GRID_W } from './art';
import { composeAvatar, headshotGrid, HEADSHOT, type AvatarLook, type Clip, type Grid } from './compose';
import { avatarPalette } from './palette';

/** Gambar grid ke canvas (Lobi, headshot). `cell` = ukuran satu sel dalam px. */
export function drawGrid(ctx: CanvasRenderingContext2D, grid: Grid, pal: Record<string, string>, ox: number, oy: number, cell: number, flip = false) {
  const w = grid[0]?.length ?? 0;
  grid.forEach((row, y) =>
    row.forEach((k, x) => {
      if (!k) return;
      ctx.fillStyle = pal[k] ?? '#000';
      const cx = flip ? w - 1 - x : x;
      ctx.fillRect(ox + cx * cell, oy + y * cell, cell, cell);
    }),
  );
}

export interface HeadshotInput extends AvatarLook {
  skinTone?: string | null;
  signatureColor?: string | null;
}

/**
 * PFP dari karakter: kepala + bahu 512 × 512 PNG di atas lingkaran warna selera (dikirim ke POST /api/me/pfp
 * `kind=headshot`; server yang crop/compress ulang pakai sharp).
 */
export async function headshotBlob(input: HeadshotInput, size = 512): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  const pal = avatarPalette(input);
  ctx.fillStyle = '#212830';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = pal.G!;
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.58, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  const cell = Math.floor(size / HEADSHOT.size);
  const off = Math.floor((size - cell * HEADSHOT.size) / 2);
  ctx.imageSmoothingEnabled = false;
  drawGrid(ctx, headshotGrid(composeAvatar(input, 'idle', 0)), pal, off, off, cell);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode_failed'))), 'image/png'));
}

export const AVATAR_SIZE = { w: GRID_W, h: GRID_H } as const;
export type { Clip };
