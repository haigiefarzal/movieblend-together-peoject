import { ITEM_COLORS } from './art';

/**
 * Palet avatar pixel. Warna kulit & warna selera datang dari loadout/profil (cuma hex valid), sisanya tetap.
 * Bayangan = campur ke tinta, jadi warna apa pun tetap punya volume.
 */

const HEX6 = /^#[0-9a-f]{6}$/i;

export const INK = '#11151a';
export const DEFAULT_SKIN = '#C68863';
/** Oranye logo = sisi A, dipakai kalau orangnya belum milih warna selera. */
export const DEFAULT_SIGNATURE = '#ED7524';

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x
    .map((v, i) => Math.round(v + (y[i]! - v) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function safeHex6(v: string | null | undefined, fallback: string): string {
  return v && HEX6.test(v) ? v : fallback;
}

export type Palette = Record<string, string>;

export function avatarPalette(opts: { skinTone?: string | null; signatureColor?: string | null } = {}): Palette {
  const skin = safeHex6(opts.skinTone, DEFAULT_SKIN);
  const sig = safeHex6(opts.signatureColor, DEFAULT_SIGNATURE);
  return {
    outline: INK,
    k: INK,
    s: skin,
    S: mixHex(skin, INK, 0.22),
    p: mixHex(skin, '#E9462E', 0.35),
    m: mixHex(skin, '#5a1f1c', 0.55),
    e: INK,
    w: '#F0EFED',
    h: '#3a2b26',
    H: '#271d19',
    l: '#5c4639',
    c: '#E4DFD6',
    C: '#B9B2A6',
    g: sig,
    G: mixHex(sig, INK, 0.28),
    n: '#3c4658',
    N: '#2b3341',
    o: '#F0EFED',
    O: '#B7BBC2',
    d: '#4f6f9c',
    D: '#3a5478',
    q: '#3d4a3f',
    Q: '#2b352d',
    y: '#E9B949',
    Y: '#B8862D',
    r: '#E9462E',
    R: '#A12A7B',
    u: mixHex(skin, '#663698', 0.45),
    b: '#A12A7B',
    B: '#6f1d55',
    ...ITEM_COLORS,
  };
}
