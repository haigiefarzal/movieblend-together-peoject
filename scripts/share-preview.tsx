/**
 * Render kartu share pakai data contoh, tanpa database & tanpa TMDB (poster diganti gambar buatan).
 * Buat ngecek tampilan template di lib/share/templates/ tiap iterasi desain.
 *
 *   pnpm share:preview <folder-output> [--scale 2]
 *
 * Varian: (1) en, skor 84 bestie, warna default, 3 poster; (2) id, skor 100 partner, warna selera sendiri,
 * nama disembunyikan; (3) en, skor 23 rival, rak belum jadi (tanpa poster).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import en from '../messages/en.json';
import id from '../messages/id.json';
import type { StoredBlend } from '../lib/blend/types';
import { shareCardData } from '../lib/share/render/data';
import { SHARE_FORMATS, type ShareFormat } from '../lib/share/render/formats';
import { renderShareCard } from '../lib/share/render/render.server';
import type { Relationship } from '../lib/types';

const out = process.argv[2];
if (!out) {
  console.error('Pakai: pnpm share:preview <folder-output> [--scale 2]');
  process.exit(1);
}
const scale = process.argv.includes('--scale') && process.argv[process.argv.indexOf('--scale') + 1] === '2' ? 2 : 1;

/** Poster buatan (abstrak) biar layout keliatan tanpa akses TMDB. */
async function fakePoster(hue: number, i: number): Promise<string> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue},55%,${38 + i * 4}%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},50%,14%)"/>
    </linearGradient></defs>
    <rect width="342" height="513" fill="url(#g)"/>
    <circle cx="${120 + i * 50}" cy="200" r="${70 + i * 10}" fill="hsl(${(hue + 180) % 360},70%,70%)" opacity=".85"/>
    <rect x="40" y="400" width="200" height="16" fill="#fff" opacity=".85"/><rect x="40" y="428" width="140" height="10" fill="#fff" opacity=".5"/>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

function blend(score: number, relationship: Relationship, hideUsernames: boolean, fun: StoredBlend['result'] extends infer R ? (R extends { reasons: { fun: infer F } } ? F : never) : never): StoredBlend {
  const choice = { public: true, hideRatings: true, hideUsernames };
  return {
    id: 'preview',
    inviterId: 'a',
    inviteeId: 'b',
    expiresAt: '2026-12-20T00:00:00Z',
    inviterRelationship: relationship,
    inviteeRelationship: relationship,
    relationship,
    status: 'accepted',
    share: choice,
    shareChoices: { a: choice, b: choice },
    result: {
      score,
      confidence: 'high',
      sub: { R: 0.7, O: 0.3, D: 0.8 },
      relationship,
      reasons: { match: { key: 'reason.match.sharedGenre', params: { genre: 'drama' } }, differ: { key: 'reason.differ.fewShared', params: { count: 3 } }, fun },
      personas: { a: 'a24Devotee', b: 'ghibliGuardian', duo: 'festivalDuo' },
    },
  };
}

const variants: { name: string; formats: ShareFormat[]; locale: 'en' | 'id'; blend: StoredBlend; colors?: { a: string; b: string }; posters: number; names: { a: string; b: string } }[] = [
  { name: 'buddies', formats: ['story', 'post', 'x', 'og'], locale: 'en', blend: blend(84, 'bestie', false, { key: 'reason.fun.telepathy', params: { title: 'Perfect Days' } }), posters: 3, names: { a: 'haigiefarzal', b: 'rakaputra' } },
  { name: 'couple-id', formats: ['story', 'post', 'og'], locale: 'id', blend: blend(100, 'partner', true, { key: 'reason.fun.sharedCount', params: { count: 214 } }), colors: { a: '#E2557B', b: '#4C7DFF' }, posters: 3, names: { a: 'ayu', b: 'budi' } },
  { name: 'walkout', formats: ['story', 'x'], locale: 'en', blend: blend(23, 'rival', false, { key: 'reason.differ.fewShared', params: { count: 2 } } as never), posters: 0, names: { a: 'kurosawa_fan', b: 'marvelmaxxer' } },
];

await mkdir(out, { recursive: true });
const posters = await Promise.all([200, 20, 300].map((h, i) => fakePoster(h, i)));
for (const v of variants) {
  for (const format of v.formats) {
    const data = shareCardData({
      blend: v.blend,
      shelves: null,
      usernames: v.names,
      signatureColors: v.colors,
      format,
      scale,
      locale: v.locale,
      messages: v.locale === 'id' ? id : en,
      siteUrl: 'https://movieblend.vercel.app',
    });
    if (!data) throw new Error('data null');
    const started = performance.now();
    const res = await renderShareCard({ ...data, posters: posters.slice(0, v.posters) }, {});
    const file = join(out, `${v.name}-${format}.png`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    const { width, height } = SHARE_FORMATS[format];
    console.log(`${file}  ${width * scale}×${height * scale}  ${Math.round(performance.now() - started)} ms`);
  }
}
