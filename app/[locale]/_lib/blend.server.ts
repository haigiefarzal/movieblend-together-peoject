import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { rlsCanSeeBlend } from '@/lib/blend/http.server';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { blendId } from '@/lib/blend/schemas';
import { memberBlend } from '@/lib/blend/service';
import type { StoredResult } from '@/lib/blend/types';
import { normalizeScore } from '@/lib/engine/tier';
import { sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Relationship } from '@/lib/types';
import { verifiedRelationship } from '@/components/reveal/moments';

/**
 * Data halaman hasil /blend/[id] (Orang B tiruan/haigie). Urutan cek sama persis dengan GET /api/blends/[id]:
 * id valid → RLS boleh lihat baris blend-nya → anggota → status accepted. Gagal di mana pun = null (halaman 404,
 * nggak bocorin blend-nya ada atau nggak).
 *
 * Profil dua anggota diambil pakai admin, TAPI cuma buat dua id yang dibaca dari blend yang udah lolos cek di atas,
 * dan cuma data publik (username, verified, warna selera, loadout yang dibersihin).
 */

export interface BlendMemberCard {
  name: string | null;
  verified: boolean;
  signatureColor: string | null;
  loadout: PublicLoadout;
}

export interface BlendPageData {
  id: string;
  you: 'a' | 'b';
  /** Dibulatkan (normalizeScore). Tier dihitung di UI: tierLabelKey(score, relationship). */
  score: number;
  relationship: Relationship;
  result: StoredResult;
  members: { a: BlendMemberCard; b: BlendMemberCard };
}

export async function loadBlendPage(id: string, userId: string): Promise<BlendPageData | null> {
  if (!blendId.safeParse(id).success) return null;
  if (!(await rlsCanSeeBlend(id))) return null;

  let blend;
  try {
    blend = await memberBlend(supabaseBlendRepo(), id, userId);
  } catch (e) {
    if (e instanceof HttpError) return null;
    throw e;
  }
  if (blend.status !== 'accepted' || !blend.inviteeId || !blend.result || !blend.relationship) return null;
  // Penjaga kedua `cheek-kiss` (docs/moments.md): partner cuma kalau pilihan dua anggota partner.
  blend.relationship = verifiedRelationship(blend.relationship, blend.inviterRelationship, blend.inviteeRelationship);

  const cards = await memberCards([blend.inviterId, blend.inviteeId]);
  const a = cards.get(blend.inviterId);
  const b = cards.get(blend.inviteeId);
  if (!a || !b) return null;

  return {
    id: blend.id,
    you: blend.inviterId === userId ? 'a' : 'b',
    score: normalizeScore(blend.result.score),
    relationship: blend.relationship,
    result: blend.result,
    members: { a, b },
  };
}

async function memberCards(ids: string[]): Promise<Map<string, BlendMemberCard>> {
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('id, username, verified, signature_color, loadout')
    .in('id', ids);
  if (error) throw error;
  const prefix = pfpPrefix();
  return new Map(
    (data ?? []).map((p) => [
      p.id,
      { name: p.username, verified: p.verified, signatureColor: p.signature_color, loadout: sanitizeLoadout(p.loadout, prefix) },
    ]),
  );
}
