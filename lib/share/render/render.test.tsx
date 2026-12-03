import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import { EMPTY_SHELVES } from '@/tests/fixtures/blend-repo';
import { shareCardData } from './data';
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
  }, 60_000);
});
