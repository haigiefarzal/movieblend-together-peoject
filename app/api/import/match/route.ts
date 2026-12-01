import { NextResponse, type NextRequest } from 'next/server';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { matchRequest } from '@/lib/import/schemas';
import { matchFilmsOnServer } from '@/lib/tmdb/match.server';

/**
 * POST { films: [{ name, year }] } (maks 100) -> [{ name, year, status, tmdbId }]
 * Cuma judul + tahun yang dikirim; ZIP-nya sendiri diproses di browser.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, matchRequest, 64 * 1024);
  if (!body.ok) return body.response;

  try {
    const results = await matchFilmsOnServer(body.data.films);
    return NextResponse.json({
      results: results.map(({ name, year, status, tmdbId }) => ({ name, year, status, tmdbId })),
    });
  } catch (error) {
    console.error('match failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
