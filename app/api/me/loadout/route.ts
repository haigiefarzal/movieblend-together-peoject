import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { fail, readJson, requireUser } from '@/lib/api/http';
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
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request, body, 512);
  if (!parsed.ok) return parsed.response;
  const supabase = await createClient();
  const { data, error } =
    'skinTone' in parsed.data
      ? await supabase.rpc('set_skin_tone', { p_tone: parsed.data.skinTone })
      : await supabase.rpc('equip_item', { p_slot: parsed.data.slot, p_item_id: parsed.data.itemId });
  if (error) {
    const known = Object.entries(ERRORS).find(([k]) => error.message.includes(k));
    return known ? fail(known[1][0], known[1][1]) : fail('unavailable', 503);
  }
  return NextResponse.json({ loadout: sanitizeLoadout(data, pfpPrefix()) });
}
