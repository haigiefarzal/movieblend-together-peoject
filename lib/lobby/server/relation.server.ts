import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ChatRequestRow } from '@/lib/supabase/database.types';

export interface Relation {
  blocked: boolean; // salah satu ngeblokir (yang mana nggak pernah dibocorin)
  viewerFollows: boolean;
  targetFollows: boolean;
  chat: Pick<ChatRequestRow, 'id' | 'from_id' | 'to_id' | 'status'> | null;
}

/** Hubungan dua orang dari sudut pandang `viewer`. */
export async function relation(viewer: string, target: string): Promise<Relation> {
  const db = createAdminClient();
  const [lo, hi] = viewer < target ? [viewer, target] : [target, viewer];
  const [blocks, follows, chat] = await Promise.all([
    db
      .from('blocks')
      .select('blocker_id')
      .or(`and(blocker_id.eq.${viewer},blocked_id.eq.${target}),and(blocker_id.eq.${target},blocked_id.eq.${viewer})`),
    db
      .from('follows')
      .select('follower_id')
      .or(`and(follower_id.eq.${viewer},followee_id.eq.${target}),and(follower_id.eq.${target},followee_id.eq.${viewer})`),
    db
      .from('chat_requests')
      .select('id, from_id, to_id, status')
      .or(`and(from_id.eq.${lo},to_id.eq.${hi}),and(from_id.eq.${hi},to_id.eq.${lo})`)
      .maybeSingle(),
  ]);
  for (const r of [blocks, follows, chat]) if (r.error) throw r.error;
  return {
    blocked: (blocks.data ?? []).length > 0,
    viewerFollows: (follows.data ?? []).some((f) => f.follower_id === viewer),
    targetFollows: (follows.data ?? []).some((f) => f.follower_id === target),
    chat: chat.data,
  };
}

export const followState = (r: Relation): 'none' | 'following' | 'mutual' =>
  r.viewerFollows && r.targetFollows ? 'mutual' : r.viewerFollows ? 'following' : 'none';

/** Status obrolan dari sudut pandang `viewer` (yang 'blocked' nggak pernah keliatan). */
export function chatState(r: Relation, viewer: string): { status: 'none' | 'pending_out' | 'pending_in' | 'accepted' | 'declined'; id: string | null } {
  const c = r.chat;
  if (!c || c.status === 'blocked') return { status: 'none', id: null };
  if (c.status === 'accepted') return { status: 'accepted', id: c.id };
  if (c.status === 'pending') return { status: c.from_id === viewer ? 'pending_out' : 'pending_in', id: c.id };
  // Ditolak: yang minta cuma lihat "nggak bisa", yang nolak bisa minta balik.
  return c.from_id === viewer ? { status: 'declined', id: null } : { status: 'none', id: null };
}
