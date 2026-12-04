import { routing } from '@/i18n/routing';
import { safeNextPath } from '@/lib/safe-redirect';

/** Basis palsu buat normalisasi path (nggak pernah dipakai buat request). */
const BASE = 'http://next.invalid';

/**
 * Tujuan setelah login: cuma path di situs sendiri yang diawali prefix locale (`/en/...`, `/id/...`).
 * Selain itu (kosong, situs luar, `/auth/...`, `/api/...`, path tanpa locale) → `/<lang>/home`.
 *
 * Path dinormalisasi dulu pakai parser URL (WHATWG) sebelum prefix-nya dicek, jadi segmen titik (`/en/../auth/confirm`),
 * versi persen (`/en/%2e%2e/api/me/export`) dan backslash (`/en/..\api`) nggak bisa lolos dari prefix locale.
 * Yang dibalikin = hasil normalisasinya (path + query, tanpa hash), bukan string mentah.
 * (Dipindah dari `app/[locale]/_lib/` ke `lib/` biar `app/auth/confirm` (wilayah A) nggak impor dari folder B.)
 */
export function appNextPath(raw: unknown, lang: string): string {
  const fallback = `/${lang}/home`;
  const path = safeNextPath(typeof raw === 'string' ? raw : null, '');
  if (!path || path.length > 512) return fallback;
  let url: URL;
  try {
    url = new URL(path, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  const p = url.pathname;
  const ok = routing.locales.some((l) => p === `/${l}` || p.startsWith(`/${l}/`));
  return ok ? p + url.search : fallback;
}

/** Locale dari path (`/id/blend/x` → `id`), selain itu default. */
export function localeOfPath(path: string): string {
  const seg = path.split(/[/?#]/)[1] ?? '';
  return (routing.locales as readonly string[]).includes(seg) ? seg : routing.defaultLocale;
}
