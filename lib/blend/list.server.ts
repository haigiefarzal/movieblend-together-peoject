import 'server-only';
import { normalizeScore } from '@/lib/engine/tier';
import { sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Relationship } from '@/lib/types';

/**
 * Daftar blend buat dashboard /home (Orang B tiruan/haigie, 4 Des; file di wilayah A, ditandai di PR).
 *
 * - Baris blend dibaca pakai sesi user → RLS yang nentuin: pengundang lihat undangannya (termasuk pending),
 *   yang diundang cuma lihat yang udah accepted. Kolom ditulis satu-satu: `token_hash` nggak di-grant.
 * - Username + loadout partner diambil pakai admin, TAPI cuma buat id yang balik dari query RLS di atas,
 *   dan cuma data publik (username, warna selera, loadout).
 */

export interface BlendListItem {
  id: string;
  you: 'a' | 'b';
  status: 'pending' | 'accepted' | 'declined';
  /** Skor dibulatkan (normalizeScore); tier dihitung di UI pakai tierLabelKey(score, relationship). */
  score: number | null;
  relationship: Relationship;
  createdAt: string;
  acceptedAt: string | null;
  expiresAt: string;
  partner: { username: string | null; signatureColor: string | null; loadout: PublicLoadout } | null;
}

const RELS = new Set<Relationship>(['bestie', 'partner', 'rival', 'family']);

export async function listBlends(userId: string): Promise<BlendListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('blends')
    .select('id, inviter_id, invitee_id, status, relationship, inviter_relationship, score, created_at, accepted_at, expires_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const rows = data ?? [];

  const partnerIds = [
    ...new Set(rows.map((r) => (r.inviter_id === userId ? r.invitee_id : r.inviter_id)).filter((id): id is string => Boolean(id))),
  ];
  const partners = new Map<string, BlendListItem['partner']>();
  if (partnerIds.length) {
    const { data: ps, error: pError } = await createAdminClient()
      .from('profiles')
      .select('id, username, signature_color, loadout')
      .in('id', partnerIds);
    if (pError) throw pError;
    const prefix = pfpPrefix();
    for (const p of ps ?? [])
      partners.set(p.id, { username: p.username, signatureColor: p.signature_color, loadout: sanitizeLoadout(p.loadout, prefix) });
  }

  return rows.map((r) => {
    const you = r.inviter_id === userId ? 'a' : 'b';
    const partnerId = you === 'a' ? r.invitee_id : r.inviter_id;
    const rel = (r.relationship ?? r.inviter_relationship) as Relationship;
    return {
      id: r.id,
      you,
      status: r.status as BlendListItem['status'],
      score: r.score === null ? null : normalizeScore(Number(r.score)),
      relationship: RELS.has(rel) ? rel : 'bestie',
      createdAt: r.created_at,
      acceptedAt: r.accepted_at,
      expiresAt: r.expires_at,
      partner: partnerId ? (partners.get(partnerId) ?? null) : null,
    };
  });
}
