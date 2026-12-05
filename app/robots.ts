import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo/site';

/**
 * robots.txt. Halaman privat nggak diblokir di sini, sengaja: mereka pakai `noindex`, dan Google cuma bisa baca `noindex`
 * kalau boleh nge-crawl. Yang diblokir cuma endpoint (API, auth). Gambar kartu share tetap boleh (pratinjau X/Twitter
 * ngikutin robots.txt).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/api/share/'], disallow: ['/api/', '/auth/'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
