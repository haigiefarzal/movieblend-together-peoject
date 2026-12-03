import { NextResponse } from 'next/server';
import { fail, requireUser } from '@/lib/api/http';
import { currentLoadout, itemsForUser } from '@/lib/items/catalog.server';
import { evaluateAndGrant, userWatches } from '@/lib/items/grant.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout } from '@/lib/profile/public';

/**
 * GET -> isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang.
 * Item starter gratis buat semua (owned = true).
 */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const progress = await evaluateAndGrant(auth.user.id, await userWatches(auth.user.id));
    const [{ items, owned }, loadout] = await Promise.all([itemsForUser(), currentLoadout(auth.user.id)]);
    const byItem = new Map(progress.map((p) => [p.itemId, p]));
    return NextResponse.json({
      loadout: sanitizeLoadout(loadout, pfpPrefix()),
      items: items.map((i) => {
        const p = byItem.get(i.id);
        return {
          ...i,
          owned: i.source === 'starter' || owned.has(i.id),
          acquiredAt: owned.get(i.id) ?? null,
          progress: p ? { current: p.current, target: p.target, remaining: p.remaining } : null,
        };
      }),
    });
  } catch (error) {
    console.error('items failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 503);
  }
}
