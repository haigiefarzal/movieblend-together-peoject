import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import { EMPTY_SHELVES } from '@/tests/fixtures/blend-repo';
import sharp from 'sharp';
import { marqueeLight } from '@/lib/share/templates/marquee';
import { MOTIFS } from '@/lib/share/templates/sprites';
import { shareCardData, type ShareCardData } from './data';
import { SHARE_FORMATS } from './formats';
import { renderShareCard } from './render.server';

describe('render kartu share (next/og)', () => {
  it('font & logo dari repo kebaca, hasilnya PNG ukuran format', async () => {
    const data = shareCardData({
      blend: {
        id: 'b',
        inviterId: 'a',
        inviteeId: 'b',
        expiresAt: '',
        inviterRelationship: 'bestie',
        inviteeRelationship: 'bestie',
        relationship: 'bestie',
        status: 'accepted',
        share: { public: true, hideRatings: true, hideUsernames: false },
        shareChoices: { a: { public: true, hideRatings: true, hideUsernames: false }, b: { public: true, hideRatings: true, hideUsernames: false } },
        result: {
          score: 64,
          confidence: 'medium',
          sub: { R: 0.5, O: 0.1, D: 0.8 },
          relationship: 'bestie',
          reasons: {
            match: { key: 'reason.match.sharedGenre', params: { genre: 'drama' } },
            differ: { key: 'reason.differ.fewShared', params: { count: 3 } },
            fun: { key: 'reason.fun.sharedCount', params: { count: 3 } },
          },
          personas: { a: 'eclectic', b: 'eclectic', duo: 'eclectic' },
        },
      },
      shelves: EMPTY_SHELVES,
      usernames: { a: 'a', b: 'b' },
      format: 'og',
      scale: 1,
      locale: 'en',
      messages: en,
    })!;
    const res = await renderShareCard(data, { 'Cache-Control': 'private, no-store' });
    const png = Buffer.from(await res.arrayBuffer());
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200); // lebar dari header IHDR
    expect(png.readUInt32BE(20)).toBe(630);
    expect(res.headers.get('cache-control')).toBe('private, no-store');

    // Semua format (portrait dengan poster & tanpa poster, landscape) + scale 2 kerender tanpa error, ukurannya pas.
    const poster = `data:image/png;base64,${(await sharp({ create: { width: 2, height: 3, channels: 3, background: '#556677' } }).png().toBuffer()).toString('base64')}`;
    const cases = [
      { format: 'story', scale: 1, posters: [poster, poster, poster] },
      { format: 'story', scale: 1, posters: [] },
      { format: 'post', scale: 1, posters: [poster, poster] },
      { format: 'x', scale: 1, posters: [] },
      { format: 'og', scale: 2, posters: [] },
    ] as const;
    for (const c of cases) {
      const { width, height } = SHARE_FORMATS[c.format];
      const out = await renderShareCard({ ...data, format: c.format, width, height, scale: c.scale, posters: [...c.posters] }, {});
      const buf = Buffer.from(await out.arrayBuffer());
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], `${c.format}@${c.scale}`).toEqual([width * c.scale, height * c.scale]);
    }

    // Tiap motif sprite kerender (kotak sprite sama, jadi cukup satu format).
    for (const motif of MOTIFS) {
      const out = await renderShareCard({ ...data, motif }, {});
      expect(out.status, motif).toBe(200);
      expect(Buffer.from(await out.arrayBuffer()).subarray(1, 4).toString(), motif).toBe('PNG');
    }
  }, 120_000);

  it('lampu: gradasi logo kalau dua-duanya warna default, warna selera kalau ada', () => {
    const base = { format: 'story', width: 1080, height: 1920, scale: 1, posters: [] } as unknown as ShareCardData;
    const brand = marqueeLight({ ...base, colors: { a: '#ED7524', b: '#198294' } });
    expect(brand.stops).toHaveLength(4);
    const own = marqueeLight({ ...base, colors: { a: '#E2557B', b: '#4C7DFF' } });
    expect(own.stops).toEqual([
      [226, 85, 123],
      [76, 125, 255],
    ]);
    // Tanpa poster, lampu B pindah ke bawah (sprite besar) dan area poster nggak lagi ditenangin.
    expect(own.b.y).toBeGreaterThan(1000);
    expect(marqueeLight({ ...base, colors: { a: '#E2557B', b: '#4C7DFF' }, posters: ['x'] }).b.y).toBeLessThan(1000);
  });
});
