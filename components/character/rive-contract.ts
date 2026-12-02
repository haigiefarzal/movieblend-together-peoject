import type { Socket } from '@/lib/types';

/**
 * Kontrak file Rive karakter 2D "Kru MovieBlend" (docs/characters.md).
 * Murni data + fungsi murni, biar bisa dites dan dipakai di mana aja.
 *
 * Satu file `.riv` isinya:
 * - artboard + state machine + view model `Character` (satu karakter, dipakai profil, Ruang Ganti, Lobi);
 * - artboard + state machine + view model `Duo` (dua karakter di satu timeline buat momen ketemu, B3).
 * Semua yang diganti dari kode lewat data binding (view model), bukan state machine input (udah deprecated).
 */

export const RIVE_SRC = '/rive/character.riv';
/** WASM runtime di-host sendiri (scripts/copy-rive-wasm.mjs), jangan ambil dari CDN. */
export const RIVE_WASM_URL = '/rive/runtime/rive.wasm';
export const RIVE_WASM_FALLBACK_URL = '/rive/runtime/rive_fallback.wasm';

export const CHARACTER = { artboard: 'Character', stateMachine: 'Character', viewModel: 'Character' } as const;
export const DUO = { artboard: 'Duo', stateMachine: 'Duo', viewModel: 'Duo' } as const;

/** Nama properti di view model `Character`. Tipe di Rive ditulis di komentar. */
export const PROP = {
  hair: 'hair', // enum: id rambut
  outfit: 'outfit', // enum: id outfit
  skin: 'skin', // color
  signature: 'signature', // color: warna selera, dipakai di outfit
  clip: 'clip', // enum: animasi solo yang lagi jalan
  still: 'still', // boolean: true = pose diam (prefers-reduced-motion)
} as const;

/** Aksesori per soket = properti enum bernama sama dengan soket. Nilai `none` = kosong. */
export const SOCKETS: readonly Socket[] = ['head', 'face', 'back', 'handL', 'handR', 'feet', 'aura'];
export const NONE = 'none';

export const SOLO_CLIPS = ['idle', 'walk', 'sit', 'wave'] as const;
/** Momen di artboard `Duo` (docs/moments.md, klip v1). */
export const DUO_MOMENTS = [
  'hug',
  'high-five-popcorn',
  'fist-bump',
  'handshake',
  'popcorn-fight',
  'cheek-kiss',
  'shoulder-lean',
] as const;
export type SoloClip = (typeof SOLO_CLIPS)[number];
export type DuoMoment = (typeof DUO_MOMENTS)[number];

/**
 * Nilai enum yang aman di-set. Rive diam-diam nolak nilai yang nggak ada,
 * jadi kita pilih sendiri: yang diminta → fallback → nilai pertama. `undefined` = enum kosong / belum kebaca.
 */
export function pickEnumValue(values: readonly string[], wanted?: string | null, fallback?: string): string | undefined {
  if (values.length === 0) return undefined;
  if (wanted && values.includes(wanted)) return wanted;
  if (fallback && values.includes(fallback)) return fallback;
  return values[0];
}

/** `#rgb` / `#rrggbb` → [r, g, b] 0..255. Selain hex = null (warna dari data user nggak dipercaya). */
export function hexToRgb(hex: string | undefined | null): [number, number, number] | null {
  if (!hex) return null;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** `cheek-kiss` cuma boleh kalau DUA pihak milih partner (docs/moments.md). Selain itu turun ke `hug`. */
export function safeMoment(moment: DuoMoment, bothChosePartner: boolean): DuoMoment {
  return moment === 'cheek-kiss' && !bothChosePartner ? 'hug' : moment;
}
