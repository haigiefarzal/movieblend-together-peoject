import type { CSSProperties } from 'react';

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Sama persis dengan --mb-blend di app/globals.css. */
export const BLEND_GRADIENT =
  'linear-gradient(90deg, var(--mb-a), var(--mb-mid-1) 40%, var(--mb-mid-2) 65%, var(--mb-b))';

/** Terima cuma hex (#rgb / #rrggbb). Warna dari data user nggak pernah masuk CSS mentah. */
export function safeHex(color: string | undefined | null): string | undefined {
  return color && HEX.test(color) ? color : undefined;
}

/**
 * Pasang warna selera A dan B ke subtree. Gradasi tengahnya dicampur di oklch biar warna apa pun nyambung.
 * Tanpa warna = gradasi logo (oranye → teal lewat magenta & ungu), lihat docs/design.md.
 */
export function accentStyle(colorA?: string | null, colorB?: string | null): CSSProperties {
  const a = safeHex(colorA);
  const b = safeHex(colorB);
  if (!a && !b) return {};
  const style: Record<string, string> = {};
  if (a) style['--mb-a'] = a;
  if (b) style['--mb-b'] = b;
  style['--mb-mid-1'] = 'color-mix(in oklch, var(--mb-a) 62%, var(--mb-b))';
  style['--mb-mid-2'] = 'color-mix(in oklch, var(--mb-a) 30%, var(--mb-b))';
  // Custom property di-resolve di elemen tempat dia dideklarasi, jadi gradasi harus dideklarasi ulang di sini
  // (kalau nggak, --mb-blend tetap pakai warna dari :root).
  style['--mb-blend'] = BLEND_GRADIENT;
  return style as CSSProperties;
}
