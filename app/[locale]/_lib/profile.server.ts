import 'server-only';
import { cache } from 'react';
import { decorationFrame, type DecorationFrame, type Rarity } from '@/components/identity/wardrobe';
import { publicProfile } from '@/lib/profile/public.server';
import type { PublicProfile } from '@/lib/profile/public';
import { createClient } from '@/lib/supabase/server';

export interface ProfileBadgeItem {
  slug: string;
  rarity: Rarity;
  source: 'taste' | 'duo';
}

export interface ProfilePageData extends PublicProfile {
  /** Bingkai dekorasi yang dipasang (cuma item non-premium dengan aset publik). */
  frame: DecorationFrame | null;
  /** Badge item (Item Selera / Set Duo) + kelangkaannya, urut dari yang paling langka. */
  badgeItems: ProfileBadgeItem[];
}

const RARITY_ORDER: Record<Rarity, number> = { legendary: 0, epic: 1, rare: 2, common: 3 };

/**
 * Profil publik buat halaman /u/[username] (Orang B tiruan/haigie). Isi dari `publicProfile` (A5: cuma data publik,
 * Rak Film ikut izin + umur). Di sini cuma ditambah data katalog yang memang publik (RLS: katalog aktif boleh dibaca
 * siapa pun): bingkai dekorasi + kelangkaan badge. `cache` = sekali per request (metadata + halaman).
 */
export const loadProfile = cache(async (username: string): Promise<ProfilePageData | null> => {
  const profile = await publicProfile(username);
  if (!profile) return null;
  const badgeSlugs = profile.badges.filter((b) => b !== 'verified');
  const slugs = [...new Set([...(profile.loadout.decoration ? [profile.loadout.decoration] : []), ...badgeSlugs])];
  let rows: { slug: string; rarity: string; source: string; premium: boolean; frame2d: unknown }[] = [];
  if (slugs.length) {
    const supabase = await createClient();
    const { data, error } = await supabase.from('items').select('slug, rarity, source, premium, frame2d').in('slug', slugs);
    if (error) throw error;
    rows = data ?? [];
  }
  const deco = rows.find((r) => r.slug === profile.loadout.decoration);
  const badgeItems = rows
    .filter((r) => badgeSlugs.includes(r.slug) && (r.source === 'taste' || r.source === 'duo'))
    .map((r) => ({
      slug: r.slug,
      rarity: (['common', 'rare', 'epic'].includes(r.rarity) ? r.rarity : 'common') as Rarity,
      source: r.source as 'taste' | 'duo',
    }))
    .sort((x, y) => RARITY_ORDER[x.rarity] - RARITY_ORDER[y.rarity]);
  return { ...profile, frame: deco && !deco.premium ? decorationFrame(deco.frame2d) : null, badgeItems };
});
