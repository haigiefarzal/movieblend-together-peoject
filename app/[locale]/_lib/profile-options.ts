/**
 * Pilihan & tipe profil yang aman dipakai di browser (tanpa zod, biar bundle client kecil).
 * Validasinya di profile-schema.ts.
 */

/** Warna selera siap pilih: 6 warna logo + 6 tambahan yang tetap kebaca di arang. Bebas pilih hex lain juga. */
export const SIGNATURE_SWATCHES = [
  '#ED7524', '#E9462E', '#A12A7B', '#663698', '#2C5C8B', '#198294',
  '#E2B33C', '#4F9D69', '#D9577F', '#5B7FD6', '#8C6A4F', '#9AA3AD',
] as const;

export interface Privacy {
  showInLobby: boolean;
  shelf: 'public' | 'mutuals' | 'private';
  chat: 'mutuals' | 'requests' | 'nobody';
}

/** Nilai yang dipaksa trigger `profiles_enforce_minor_privacy` selama umur belum dikonfirmasi 18+. */
export const MINOR_PRIVACY: Privacy = { showInLobby: false, shelf: 'private', chat: 'nobody' };

/** Tebakan awal dari browser: region dari bahasa (id-ID -> ID), zona waktu dari Intl. Cuma saran, pengguna yang milih. */
export function guessRegion(languages: readonly string[]): string | null {
  for (const lang of languages) {
    const m = /-([A-Za-z]{2})(?:-|$)/.exec(lang);
    if (m?.[1]) return m[1].toUpperCase();
  }
  return null;
}
