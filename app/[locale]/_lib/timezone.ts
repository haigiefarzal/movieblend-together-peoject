/**
 * Zona waktu cadangan (B tiruan/haigie, review B-1). Zona waktu resmi ada di Profile; selama belum diisi (langkah 1
 * onboarding dilewati), server dulu jatuh ke zona server (UTC), jadi jam kedaluwarsa kode `MB-XXXX` kebaca udah lewat
 * buat pengguna UTC+7. Browser nyimpen zonanya sendiri di cookie fungsional kecil ini; server cuma pakai kalau valid.
 */
export const TZ_COOKIE = 'mb_tz';

/** Nama zona IANA yang dikenal runtime, atau null. */
export function validTimeZone(value: string | null | undefined): string | null {
  if (!value || value.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(value)) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return value;
  } catch {
    return null;
  }
}
