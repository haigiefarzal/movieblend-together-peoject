/**
 * Latar koleksi kostum film (item `backdrop`, Orang B tiruan/haigie, owner 4 Des). Ukuran & skala sama dengan latar lain
 * (scenes.ts): 48 × 60, satu piksel = satu sel avatar, avatar berdiri di x 13–34, y 30–57.
 */
import { C, Pix, mix, rng } from './lib';

/** Langit gurun senja: ungu di atas → oranye → kuning pucat di cakrawala. */
function duskSky(p: Pix, h: number) {
  const stops = ['#2b2a45', '#5a3561', '#a8466a', '#e9734a', '#f6b25a'];
  for (let y = 0; y < h; y++) {
    const u = (y / (h - 1)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(u));
    p.ditherRect(0, y, p.w, 1, stops[i]!, stops[i + 1]!, u - i);
  }
  const r = rng(91);
  for (let n = 0; n < 9; n++) p.set(Math.floor(r() * p.w), Math.floor(r() * 10), r() > 0.5 ? C.ivory : C.gray);
}

export const FILM_BACKDROPS: Record<string, () => Pix> = {
  // Little Miss Sunshine: bus kuning-krem keluarga Hoover di jalan gurun pas matahari turun.
  'hoover-bus-little-miss-sunshine': () => {
    const p = new Pix(48, 60, '#2b2a45');
    duskSky(p, 40);
    p.glow(37, 27, 14, 10, '#f8d16a', 0.55);
    p.disc(37, 27, 4, '#f8d16a');
    // Bukit datar (mesa) di kejauhan.
    const mesa = '#5b2f45';
    p.rect(0, 28, 13, 12, mesa);
    p.rect(2, 26, 8, 2, mesa);
    p.rect(39, 30, 9, 10, mesa);
    p.rect(42, 28, 5, 2, mesa);
    // Tanah gurun + jalan aspal bergaris kuning.
    p.ditherRect(0, 40, 48, 20, '#c9874a', '#9e5f36', (_i, j) => (j - 40) / 20);
    p.rect(0, 47, 48, 8, '#3b3436');
    p.rect(0, 47, 48, 1, '#4a4244');
    for (let x = 1; x < 48; x += 6) p.rect(x, 51, 3, 1, C.gold);
    // Bus (tampak samping, depan di kanan): atas krem, bawah kuning, jendela berderet, garis luar tinta.
    const ink = C.ink;
    const cream = '#F3E9DC';
    const yellow = '#F2C230';
    const yellowDark = '#C99A1E';
    p.rect(3, 30, 43, 17, ink);
    p.rect(4, 31, 41, 7, cream);
    p.rect(4, 38, 41, 1, mix(cream, yellow, 0.5));
    p.rect(4, 39, 41, 6, yellow);
    p.rect(4, 45, 41, 1, yellowDark);
    for (const x of [3, 45]) {
      p.set(x, 30, '#a8466a');
      p.set(x, 46, '#3b3436');
    }
    for (const x of [5, 12, 19, 26, 33]) {
      p.rect(x, 33, 6, 3, '#3D5568');
      p.rect(x, 33, 6, 1, '#6F8CA3');
    }
    p.rect(40, 33, 4, 4, '#3D5568');
    p.rect(40, 33, 4, 1, '#6F8CA3');
    p.rect(26, 39, 1, 6, yellowDark); // pintu geser
    p.rect(30, 41, 2, 1, C.gray); // gagang pintu
    p.disc(44, 41, 1.2, C.ivory); // lampu depan
    p.rect(45, 44, 2, 1, C.gray); // bumper
    p.rect(1, 44, 2, 1, C.gray);
    for (const cx of [11, 37]) {
      p.disc(cx, 47, 3, ink);
      p.disc(cx, 47, 1.3, C.gray);
    }
    return p;
  },
};
