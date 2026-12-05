import 'server-only';
import { personaOf } from '@/lib/engine/persona';
import { publicEnv } from '@/lib/env';
import { userWatches } from '@/lib/items/grant.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadCatalog } from '@/lib/tmdb/details.server';
import { safeSignature, sanitizeLoadout, topFour, type PublicLoadout, type PublicProfile } from './public';

export const pfpPrefix = () => `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/pfp/`;

/**
 * Profil publik berdasarkan username Letterboxd yang udah diverifikasi (huruf besar/kecil diabaikan). null kalau nggak ada.
 * Top 4 (isi Rak Film) cuma tampil kalau pemiliknya milih Rak Film publik DAN udah dikonfirmasi 18+ (CLAUDE.md:
 * di bawah 18 tahun Rak Film privat; trigger database juga maksa ini). Default: kosong.
 */
export async function publicProfile(username: string, opts: { exactCase?: boolean } = {}): Promise<PublicProfile | null> {
  if (!/^[A-Za-z0-9_]{1,30}$/.test(username)) return null;
  const db = createAdminClient();
  // Cocok persis (tanpa beda huruf besar/kecil): `_` di-escape biar bukan wildcard LIKE.
  const { data: rows, error } = await db
    .from('profiles')
    .select('id, username, verified, signature_color, loadout, privacy, is_adult')
    .ilike('username', username.replace(/_/g, '\\_'))
    .eq('verified', true)
    .limit(2);
  if (error) throw error;
  if ((rows ?? []).length !== 1) return null;
  const profile = rows?.[0];
  if (!profile?.username) return null;
  // API publik di-cache CDN per URL: tiap variasi huruf besar/kecil = URL baru = cache miss. Cuma ejaan asli yang dilayani.
  if (opts.exactCase && profile.username !== username) return null;

  const watches = await userWatches(profile.id);
  const catalog = await loadCatalog(watches.map((w) => w.tmdbId));
  const { data: owned, error: invError } = await db.from('inventory').select('items(slug, source)').eq('user_id', profile.id);
  if (invError) throw invError;
  const badges = [
    ...(profile.verified ? ['verified'] : []),
    ...(owned ?? [])
      .map((r) => r.items as unknown as { slug: string; source: string } | null)
      .filter((i): i is { slug: string; source: string } => Boolean(i && (i.source === 'taste' || i.source === 'duo')))
      .map((i) => i.slug),
  ];
  return {
    username: profile.username,
    verified: profile.verified,
    signatureColor: safeSignature(profile.signature_color),
    loadout: sanitizeLoadout(profile.loadout, pfpPrefix()),
    top4: profile.is_adult && (profile.privacy as { shelf?: string } | null)?.shelf === 'public' ? topFour(watches, catalog) : [],
    persona: personaOf({ watches }, catalog),
    badges,
  };
}

/** Kartu pengundang di halaman undangan: karakter + PFP aja, tanpa data film (persetujuan dua arah). */
export async function inviterCard(userId: string): Promise<{ username: string | null; loadout: PublicLoadout } | null> {
  const db = createAdminClient();
  const { data, error } = await db.from('profiles').select('username, loadout').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data ? { username: data.username, loadout: sanitizeLoadout(data.loadout, pfpPrefix()) } : null;
}
