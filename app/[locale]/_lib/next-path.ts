import { routing } from '@/i18n/routing';
import { safeNextPath } from '@/lib/safe-redirect';

/**
 * Tujuan setelah login: cuma path di situs sendiri yang diawali prefix locale (`/en/...`, `/id/...`).
 * Selain itu (kosong, situs luar, `/auth/...`, path tanpa locale) → `/<lang>/home`.
 */
export function appNextPath(raw: unknown, lang: string): string {
  const fallback = `/${lang}/home`;
  const path = safeNextPath(typeof raw === 'string' ? raw : null, '');
  if (!path || path.length > 512) return fallback;
  const ok = routing.locales.some((l) => path === `/${l}` || path.startsWith(`/${l}/`) || path.startsWith(`/${l}?`));
  return ok ? path : fallback;
}

/** Locale dari path (`/id/blend/x` → `id`), selain itu default. */
export function localeOfPath(path: string): string {
  const seg = path.split(/[/?#]/)[1] ?? '';
  return (routing.locales as readonly string[]).includes(seg) ? seg : routing.defaultLocale;
}
