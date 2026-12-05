import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { INDEXABLE_PATHS, siteUrl } from '@/lib/seo/site';

/** sitemap.xml: cuma halaman publik (`INDEXABLE_PATHS`) di tiap bahasa, plus hreflang. Profil & kartu blend nggak didaftarin. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return INDEXABLE_PATHS.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])) },
    })),
  );
}
