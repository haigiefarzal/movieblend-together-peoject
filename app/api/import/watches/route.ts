import { NextResponse, type NextRequest } from 'next/server';
import { fail, readJson, requireUser } from '@/lib/api/http';
import { evaluateAndGrant, userWatches } from '@/lib/items/grant.server';
import { saveWatches } from '@/lib/import/save.server';
import { watchesRequest } from '@/lib/import/schemas';

/**
 * POST { source, watches: [{ tmdbId, rating?, liked, watchedOn?, watchCount, letterboxdTitle? }] } (maks 1000)
 * Upsert ke tabel watches milik user yang login. ZIP menimpa data lama (lebih lengkap).
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, watchesRequest, 256 * 1024);
  if (!body.ok) return body.response;

  try {
    const result = await saveWatches(auth.user.id, body.data.source, body.data.watches, {
      overwrite: body.data.source === 'zip',
    });
    const unlocked = await unlockAfterImport(auth.user.id);
    return NextResponse.json({ ...result, unlocked });
  } catch (error) {
    console.error('save watches failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}

/** Item selera yang kebuka (slug). Gagal di sini nggak bikin import gagal. */
async function unlockAfterImport(userId: string): Promise<string[]> {
  try {
    return (await evaluateAndGrant(userId, await userWatches(userId))).filter((p) => p.unlocked).map((p) => p.slug);
  } catch (error) {
    console.error('unlock failed', error instanceof Error ? error.message : error);
    return [];
  }
}
