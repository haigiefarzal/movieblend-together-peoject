import { normalizeScore, tierLabelKey } from '@/lib/engine/tier';
import type { Rec, Relationship, SharedWatch, Shelves } from '@/lib/types';

/**
 * Urutan cerita Blend ala Wrapped (B4). Fungsi murni: dari skor + mode + rak (boleh belum jadi) → daftar slide.
 * Slide yang datanya nggak ada dilewati (mis. rak belum jadi = tanpa "Paling Kompak" & "Tonton Bareng").
 * Slide ringkasan sengaja cuma bawa skor, tier, persona duo, dan judul film pilihan: TANPA rating (bisa di-screenshot).
 */
export type StorySlide =
  | { kind: 'score'; score: number }
  | { kind: 'tier'; score: number; tierKey: string }
  | { kind: 'reason'; which: 'match' | 'differ' | 'fun' }
  | { kind: 'personas' }
  | { kind: 'badges'; items: SharedWatch[] }
  | { kind: 'tonight'; recs: Rec[] }
  | { kind: 'summary'; score: number; tierKey: string; topPick: Rec['film'] | null };

export type StoryKind = StorySlide['kind'];

/** Lama tiap slide (ms). 0 = nggak maju sendiri (ringkasan: tunggu orangnya). */
export const SLIDE_MS: Record<StoryKind, number> = {
  score: 4500,
  tier: 6000,
  reason: 6000,
  personas: 6000,
  badges: 6500,
  tonight: 6500,
  summary: 0,
};

const BADGE_ORDER = ['in-sync', 'biggest-fight', 'telepathy'] as const;

export function blendStorySlides(input: { score: number; relationship: Relationship; shelves: Shelves | null }): StorySlide[] {
  const score = normalizeScore(input.score);
  const tierKey = tierLabelKey(score, input.relationship);
  const badges = BADGE_ORDER.map((b) => input.shelves?.seenTogether.find((w) => w.badge === b)).filter(
    (w): w is SharedWatch => Boolean(w),
  );
  const tonight = (input.shelves?.watchTogether ?? []).filter((r) => Boolean(r.film.posterPath)).slice(0, 3);

  const slides: StorySlide[] = [
    { kind: 'score', score },
    { kind: 'tier', score, tierKey },
    { kind: 'reason', which: 'match' },
    { kind: 'reason', which: 'differ' },
    { kind: 'reason', which: 'fun' },
    { kind: 'personas' },
  ];
  if (badges.length) slides.push({ kind: 'badges', items: badges });
  if (tonight.length) slides.push({ kind: 'tonight', recs: tonight });
  slides.push({ kind: 'summary', score, tierKey, topPick: tonight[0]?.film ?? null });
  return slides;
}

export function slideKey(s: StorySlide): string {
  return s.kind === 'reason' ? `reason-${s.which}` : s.kind;
}
