/** Ukuran kartu share (docs/PLAN.md, bagian Share). `?scale=2` buat download resolusi 2×. */
export const SHARE_FORMATS = {
  story: { width: 1080, height: 1920 }, // Story IG
  post: { width: 1080, height: 1350 }, // feed
  x: { width: 1200, height: 675 },
  og: { width: 1200, height: 630 }, // preview link (WA, X, dll.)
} as const;

export type ShareFormat = keyof typeof SHARE_FORMATS;

export function isShareFormat(value: string): value is ShareFormat {
  return Object.hasOwn(SHARE_FORMATS, value);
}

/** Gradasi blend default dari logo (docs/brand.md): oranye = sisi A, teal = sisi B. */
export const BRAND_GRADIENT = { a: '#ED7524', b: '#198294' } as const;
