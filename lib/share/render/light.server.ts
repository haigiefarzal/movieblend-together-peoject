import 'server-only';
import sharp from 'sharp';
import { lightGrid, type LightSpec } from './light';

/**
 * Encode cahaya pixel jadi PNG (data URI) buat <img> latar kartu. Grid kecil (±90 × 160) diperbesar
 * pakai nearest-neighbour, jadi tepi kotaknya tetap tajam di scale 1 maupun 2.
 * Warnanya cuma beberapa, jadi PNG palet kecil. Di-cache per (spec, scale) karena warna selera jarang berubah.
 */
const cache = new Map<string, Promise<string>>();
const MAX_CACHE = 64;

export function lightImage(spec: LightSpec, scale: number): Promise<string> {
  const key = `${scale}:${JSON.stringify(spec)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = encode(spec, scale);
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  return job;
}

async function encode(spec: LightSpec, scale: number): Promise<string> {
  const { cols, rows, rgb } = lightGrid(spec);
  const cell = spec.cell * scale;
  const png = await sharp(Buffer.from(rgb), { raw: { width: cols, height: rows, channels: 3 } })
    .resize({ width: cols * cell, height: rows * cell, kernel: 'nearest' })
    .extract({ left: 0, top: 0, width: spec.width * scale, height: spec.height * scale })
    .png({ palette: true, colours: 128, compressionLevel: 9, dither: 0 })
    .toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}
