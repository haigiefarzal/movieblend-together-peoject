import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export const DUO_SET_MIN_SCORE = 75;
export const DUO_SET_SLUG = 'torn-ticket';

/** Set Duo (v1.1): dua pihak dapet item bareng kalau blend >= 75. Mati sampai DUO_SET_ENABLED=true. */
export function duoSetEnabled(): boolean {
  return process.env.DUO_SET_ENABLED === 'true';
}

export async function maybeGrantDuoSet(blendId: string): Promise<boolean> {
  if (!duoSetEnabled()) return false;
  const db = createAdminClient();
  const { data: blend, error } = await db.from('blends').select('inviter_id, invitee_id, score, status').eq('id', blendId).maybeSingle();
  if (error) throw error;
  if (!blend || blend.status !== 'accepted' || !blend.invitee_id || Number(blend.score) < DUO_SET_MIN_SCORE) return false;
  const { data: item, error: itemError } = await db.from('items').select('id').eq('slug', DUO_SET_SLUG).eq('active', true).maybeSingle();
  if (itemError) throw itemError;
  if (!item) return false;
  const { error: grantError } = await db.from('inventory').upsert(
    [
      { user_id: blend.inviter_id, item_id: item.id, duo_partner_id: blend.invitee_id },
      { user_id: blend.invitee_id, item_id: item.id, duo_partner_id: blend.inviter_id },
    ],
    { onConflict: 'user_id,item_id', ignoreDuplicates: true },
  );
  if (grantError) throw grantError;
  return true;
}
