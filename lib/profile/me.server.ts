import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { pfpPrefix } from './public.server';
import { sanitizeLoadout } from './public';
import { removeFolder } from './storage.server';

/**
 * Data diri sendiri buat onboarding & pengaturan. Dibaca pakai sesi user (RLS), jadi walau ada bug
 * di pemanggil, yang kebaca cuma baris milik dia.
 */
export async function ownProfile(userId: string) {
  const supabase = await createClient();
  const [{ data: profile, error }, { count: films, error: filmsError }, { data: claim, error: claimError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('username, verified, verified_at, region, locale, time_zone, signature_color, privacy, loadout, is_adult, created_at')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('watches').select('tmdb_id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('letterboxd_claims').select('username, code, expires_at').eq('user_id', userId).maybeSingle(),
  ]);
  // Jangan diam-diam balik "0 film" / "belum ada klaim" kalau sebenarnya database lagi gangguan.
  if (error ?? filmsError ?? claimError) throw error ?? filmsError ?? claimError;
  if (!profile) return null;
  const pendingClaim = claim && new Date(claim.expires_at) > new Date() ? { username: claim.username, code: claim.code, expiresAt: claim.expires_at } : null;
  return {
    username: profile.username,
    verified: profile.verified,
    verifiedAt: profile.verified_at,
    region: profile.region,
    locale: profile.locale,
    timeZone: profile.time_zone,
    signatureColor: profile.signature_color,
    privacy: profile.privacy,
    loadout: sanitizeLoadout(profile.loadout, pfpPrefix()),
    isAdult: profile.is_adult,
    films: films ?? 0,
    claim: pendingClaim,
    createdAt: profile.created_at,
  };
}

/**
 * Ekspor data milik sendiri (hak akses data). Isi blend cuma username partner + hasil gabungan,
 * bukan tontonan partner.
 */
export async function exportData(userId: string) {
  const supabase = await createClient();
  const db = createAdminClient();
  const watches: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('watches')
      .select('tmdb_id, rating, liked, watched_on, watch_count, letterboxd_title, source, updated_at')
      .eq('user_id', userId)
      .order('tmdb_id')
      .range(from, from + 999);
    if (error) throw error;
    watches.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  const [profile, blends, inventory, entitlements] = await Promise.all([
    supabase.from('profiles').select('username, verified, verified_at, region, locale, time_zone, signature_color, privacy, loadout, created_at').eq('id', userId).maybeSingle(),
    supabase.from('blends').select('id, inviter_id, invitee_id, status, relationship, score, confidence, reasons, personas, share, created_at, accepted_at'),
    supabase.from('inventory').select('acquired_at, items(slug)').eq('user_id', userId),
    supabase.from('entitlements').select('sku, status, granted_at'),
  ]);
  for (const r of [profile, blends, inventory, entitlements]) if (r.error) throw r.error;

  const partnerIds = [...new Set((blends.data ?? []).flatMap((b) => [b.inviter_id, b.invitee_id]).filter((id): id is string => Boolean(id) && id !== userId))];
  const { data: partners, error: pError } = partnerIds.length
    ? await db.from('profiles').select('id, username').in('id', partnerIds)
    : { data: [], error: null };
  if (pError) throw pError;
  const nameOf = new Map((partners ?? []).map((p) => [p.id, p.username]));

  return {
    exportedAt: new Date().toISOString(),
    profile: profile.data,
    watches,
    blends: (blends.data ?? []).map(({ inviter_id, invitee_id, ...b }) => ({
      ...b,
      role: inviter_id === userId ? 'inviter' : 'invitee',
      partner: nameOf.get((inviter_id === userId ? invitee_id : inviter_id) ?? '') ?? null,
    })),
    items: (inventory.data ?? []).map((i) => ({ slug: (i.items as unknown as { slug: string } | null)?.slug ?? null, acquiredAt: i.acquired_at })),
    purchases: entitlements.data ?? [],
  };
}

/**
 * Hapus akun + semua data: foto profil di Storage dulu, lalu user Auth (cascade ke profil, tontonan,
 * blend dua arah, inventori, entitlement, klaim; event analitik jadi anonim).
 */
export async function deleteAccount(userId: string) {
  const db = createAdminClient();
  await removeFolder(db, 'pfp', userId);
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
}
