import { tierFor } from '@/lib/engine/tier';
import type { BlendResult, Shelves } from '@/lib/types';
import type { MemberProfile, StoredBlend } from './types';

export interface BlendView {
  id: string;
  /** Kamu siapa di blend ini: a = pengundang, b = yang diundang. */
  you: 'a' | 'b';
  members: { a: { username: string | null }; b: { username: string | null } };
  result: BlendResult;
  share: StoredBlend['share'];
}

/** Gabungin hasil tersimpan + rak jadi BlendResult. Tier dihitung dari score (nggak pernah disimpan). */
export function toBlendView(blend: StoredBlend, shelves: Shelves, userId: string, members: { a: MemberProfile | null; b: MemberProfile | null }): BlendView | null {
  if (!blend.result) return null;
  return {
    id: blend.id,
    you: blend.inviterId === userId ? 'a' : 'b',
    members: { a: { username: members.a?.username ?? null }, b: { username: members.b?.username ?? null } },
    result: { ...blend.result, tier: tierFor(blend.result.score), shelves },
    share: blend.share,
  };
}
