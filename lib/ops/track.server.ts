import 'server-only';
import type { Json } from '@/lib/supabase/database.types';
import { createAdminClient } from '@/lib/supabase/admin';
import { defer } from './defer';

/**
 * Event produk (funnel). Isinya angka/kategori kecil aja: tanpa judul film, username, email, atau IP.
 * `signup` dicatat trigger database (profiles_track_signup).
 */
export type EventName =
  | 'import_done'
  | 'letterboxd_claimed'
  | 'letterboxd_verified'
  | 'invite_created'
  | 'invite_viewed'
  | 'invite_accepted'
  | 'invite_declined'
  | 'blend_deleted'
  | 'share_settings'
  | 'share_rendered'
  | 'pfp_uploaded'
  | 'item_equipped'
  | 'checkout_started'
  | 'item_bought_coins'
  | 'purchase'
  | 'refund'
  | 'data_exported'
  | 'account_deleted'
  | 'age_confirmed'
  | 'lobby_joined'
  | 'lobby_invite'
  | 'follow'
  | 'blocked'
  | 'reported'
  | 'auto_muted'
  | 'chat_requested'
  | 'chat_accepted'
  | 'chat_message';

export type EventProps = Record<string, string | number | boolean | null>;

export function track(name: EventName, userId: string | null, props: EventProps = {}) {
  defer(async () => {
    const { error } = await createAdminClient().from('events').insert({ name, user_id: userId, props: props as Json });
    if (error) console.warn(JSON.stringify({ level: 'warn', source: 'track', message: `events insert: ${error.code ?? ''}`, event: name }));
  });
}

/** Skor dibulatkan ke bawah per 10 (buat distribusi, bukan skor persis). */
export const scoreBucket = (score: number) => Math.min(90, Math.floor(score / 10) * 10);
