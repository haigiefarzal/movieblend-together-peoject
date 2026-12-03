import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { matchRequest } from '@/lib/import/schemas';
import { matchFilmsOnServer } from '@/lib/tmdb/match.server';

export const maxDuration = 60;

/**
 * POST { films: [{ name, year }] } (maks 100) -> [{ name, year, status, tmdbId }]
 * Cuma judul + tahun yang dikirim; ZIP-nya sendiri diproses di browser.
 */
export const POST = route(
  { name: 'import.match', auth: 'user', limit: 'importMatch', body: matchRequest, maxBytes: 64 * 1024 },
  async ({ body }) => {
    const results = await matchFilmsOnServer(body.films);
    return NextResponse.json({ results: results.map(({ name, year, status, tmdbId }) => ({ name, year, status, tmdbId })) });
  },
);
