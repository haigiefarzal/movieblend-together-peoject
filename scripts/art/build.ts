/** `pnpm art:build`: tulis ulang semua aset pixel (public/art, public/items/frames). Deterministik. */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { animatedWebp } from './lib';
import { BACKDROPS, city, rooftop } from './scenes';
import { DECORATIONS } from './frames';
import { FILM_BACKDROPS } from './film';
import { FRAMES, FRAME_MS, theater } from './theater';

const root = path.resolve(import.meta.dirname, '..', '..');
const art = path.join(root, 'public', 'art');
const backdrops = path.join(art, 'backdrops');
const frames = path.join(root, 'public', 'items', 'frames');
await Promise.all([mkdir(backdrops, { recursive: true }), mkdir(frames, { recursive: true })]);

await city().png(path.join(art, 'city.png'));
await rooftop().png(path.join(art, 'rooftop.png'));
// Hero landing "Malam Nonton": WebP animasi + frame diam (reduced motion). WebP lossless, bukan PNG palet: warnanya > 256.
const scene = Array.from({ length: FRAMES }, (_, f) => theater(f));
await animatedWebp(scene, FRAME_MS, path.join(art, 'theater.webp'));
await scene[0]!.webp(path.join(art, 'theater-still.webp'));
for (const [slug, draw] of Object.entries({ ...BACKDROPS, ...FILM_BACKDROPS })) await draw().png(path.join(backdrops, `${slug}.png`));
for (const [slug, draw] of Object.entries(DECORATIONS)) {
  const a = draw();
  await animatedWebp(a.frames, a.delay, path.join(frames, `${slug}.webp`));
  await a.frames[a.still]!.webp(path.join(frames, `${slug}-still.webp`));
}
console.log('art ok');
