import type { DecorationFrame } from '@/components/identity/wardrobe';

/**
 * Bingkai dekorasi yang asetnya publik (`public/items/frames/<slug>.webp`, dibikin `pnpm art:build`). Kartu Lobi cuma
 * bawa slug (`card.loadout.decorationId`); bingkai premium ada di bucket privat, jadi di sini nggak pernah ditampilin
 * (sama dengan profil publik, Keputusan B5). Tes ngecek daftar ini = isi `scripts/art/frames.ts`.
 */
export const PUBLIC_FRAMES = ['film-strip', 'popcorn-spill', 'marquee-lights', 'projector-glow', 'torn-ticket'] as const;

export function publicFrame(slug: string | null | undefined): DecorationFrame | null {
  if (!slug || !(PUBLIC_FRAMES as readonly string[]).includes(slug)) return null;
  return { animated: `/items/frames/${slug}.webp`, still: `/items/frames/${slug}-still.webp` };
}
