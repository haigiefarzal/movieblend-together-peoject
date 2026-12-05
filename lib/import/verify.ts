import type { RssList } from './rss';

/**
 * Verifikasi pemilik profil buat jalur RSS: user bikin list (boleh kosong) di Letterboxd
 * berjudul kode unik, mis. "MB-7K2Q". RSS profil memuat list terbaru, jadi kodenya kebaca tanpa scraping.
 * Jalur ZIP udah otomatis terbukti (cuma pemilik akun yang bisa export).
 */

// Tanpa 0/O/1/I/L biar nggak salah ketik.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_PATTERN = /^MB-[2-9A-HJKMNP-Z]{4}$/;

export function createVerificationCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(4);
  let code = 'MB-';
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length];
  return code;
}

/** true kalau salah satu list di RSS judulnya persis kode itu (spasi & huruf besar/kecil diabaikan). */
export function hasVerificationList(lists: readonly RssList[], code: string): boolean {
  const wanted = code.trim().toUpperCase();
  if (!CODE_PATTERN.test(wanted)) return false;
  return lists.some((list) => list.title.trim().toUpperCase() === wanted);
}
