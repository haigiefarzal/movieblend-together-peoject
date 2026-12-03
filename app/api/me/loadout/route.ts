import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { pfpPrefix } from '@/lib/profile/public.server';
import { sanitizeLoadout } from '@/lib/profile/public';
import { createClient } from '@/lib/supabase/server';

const SLOTS = ['hair', 'outfit', 'pose', 'backdrop', 'decoration', 'aura', 'head', 'face', 'back', 'handL', 'handR', 'feet'] as const;
const body = z.union([
  z.object({ slot: z.enum(SLOTS), itemId: z.uuid().nullable() }).strict(),
  z.object({ skinTone: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }).strict(),
]);

const ERRORS: Record<string, [string, number]> = {
  not_owned: ['not_owned', 403],
  item_not_found: ['item_not_found', 404],
  wrong_slot: ['wrong_slot', 400],
  invalid_slot: ['wrong_slot', 400],
  invalid_tone: ['invalid_body', 400],
};

/**
 * POST { slot, itemId | null } atau { skinTone } -> pasang/lepas item.
 * Lewat fungsi database equip_item / set_skin_tone (sesi user): server yang ngecek kepemilikan, bukan client.
 */
export const POST = route({ name: 'me.loadout', auth: 'user', limit: 'userWrite', body, maxBytes: 512 }, async ({ user, body: input }) => {
  const supabase = await createClient();
  const { data, error } =
    'skinTone' in input
      ? await supabase.rpc('set_skin_tone', { p_tone: input.skinTone })
      : await supabase.rpc('equip_item', { p_slot: input.slot, p_item_id: input.itemId });
  if (error) {
    const known = Object.entries(ERRORS).find(([k]) => error.message.includes(k));
    if (known) throw new HttpError(known[1][0], known[1][1]);
    throw error;
  }
  if ('slot' in input) track('item_equipped', user.id, { slot: input.slot, cleared: input.itemId === null });
  return NextResponse.json({ loadout: sanitizeLoadout(data, pfpPrefix()) });
});
