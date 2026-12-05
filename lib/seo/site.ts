import { routing } from '@/i18n/routing';

/**
 * SEO: halaman yang BOLEH masuk mesin pencari (path tanpa prefix locale). Sisanya `robots: { index: false }` di
 * metadata halamannya (data pribadi, token, halaman login). Tambah halaman publik baru = tambah di sini, biar masuk
 * sitemap + dapet canonical. Dijaga tes `tests/unit/seo.test.ts`.
 */
export const INDEXABLE_PATHS = ['', '/about', '/privacy'] as const;
export type IndexablePath = (typeof INDEXABLE_PATHS)[number];

/** URL situs tanpa garis miring di akhir. Dibaca langsung (bukan `publicEnv`) biar nggak butuh env Supabase. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/** Canonical + hreflang satu halaman publik. x-default = `/` (proxy next-intl milih bahasa), sama dengan header `Link`. */
export function pageAlternates(locale: string, path: IndexablePath) {
  return {
    canonical: `/${locale}${path}`,
    languages: {
      ...Object.fromEntries(routing.locales.map((l) => [l, `/${l}${path}`])),
      'x-default': path ? `/${routing.defaultLocale}${path}` : '/',
    },
  };
}

/**
 * Kode verifikasi Search Console / Bing Webmaster (bukan rahasia; isinya memang tampil di HTML). Kosong = nggak ada tag.
 * Diisi owner di env Vercel, berlaku setelah deploy ulang.
 */
export function siteVerification() {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return { ...(google ? { google } : {}), ...(bing ? { other: { 'msvalidate.01': bing } } : {}) };
}
