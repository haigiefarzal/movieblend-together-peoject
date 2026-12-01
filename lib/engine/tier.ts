import type { Relationship, Tier } from '../types';

/**
 * Satu-satunya sumber nama tier di MovieBlend.
 * UI, kartu share, OG image, dan reveal WAJIB lewat sini, lalu t(key) dari next-intl.
 * Jangan simpan label tier di database: simpan score + relationship, hitung tier saat dibaca.
 */

/** Batas bawah tiap tier (inklusif), skor 0..100 yang sudah dibulatkan. */
export const TIER_MIN: Readonly<Record<Tier, number>> = {
  cinephile: 90,
  'popcorn-buddies': 75,
  'movie-pals': 55,
  'wrong-theater': 35,
  walkout: 0,
};

export type TierLabelKey =
  | 'tier.cinephileDuo'
  | 'tier.cinephileCouple'
  | 'tier.popcornBuddies'
  | 'tier.moviePals'
  | 'tier.wrongTheater'
  | 'tier.walkout';

/**
 * Bulatkan dan jepit skor ke 0..100.
 * Tier dihitung dari skor yang SAMA dengan yang ditampilkan,
 * jadi 89.6 tampil "90%" dan tier-nya juga cinephile.
 */
export function normalizeScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function tierFor(score: number): Tier {
  const s = normalizeScore(score);
  if (s >= TIER_MIN.cinephile) return 'cinephile';
  if (s >= TIER_MIN['popcorn-buddies']) return 'popcorn-buddies';
  if (s >= TIER_MIN['movie-pals']) return 'movie-pals';
  if (s >= TIER_MIN['wrong-theater']) return 'wrong-theater';
  return 'walkout';
}

/**
 * Key i18n untuk nama tier. Butuh score DAN relationship:
 * skor >= 90 + mode 'partner' -> tier.cinephileCouple, mode lain -> tier.cinephileDuo.
 */
export function tierLabelKey(score: number, relationship: Relationship): TierLabelKey {
  const tier = tierFor(score);
  switch (tier) {
    case 'cinephile':
      return relationship === 'partner' ? 'tier.cinephileCouple' : 'tier.cinephileDuo';
    case 'popcorn-buddies':
      return 'tier.popcornBuddies';
    case 'movie-pals':
      return 'tier.moviePals';
    case 'wrong-theater':
      return 'tier.wrongTheater';
    case 'walkout':
      return 'tier.walkout';
    default: {
      const unreachable: never = tier;
      throw new Error(`Tier tidak dikenal: ${String(unreachable)}`);
    }
  }
}

/** Helper buat komponen: tierLabel(score, relationship, t) -> teks sesuai locale aktif. */
export function tierLabel(
  score: number,
  relationship: Relationship,
  t: (key: TierLabelKey) => string,
): string {
  return t(tierLabelKey(score, relationship));
}
