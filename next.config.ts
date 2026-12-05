import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { privatePathHeaders, securityHeaders } from './lib/security/headers';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Font & logo kartu share dibaca pakai fs di route next/og; pastiin ikut ke output serverless.
  outputFileTracingIncludes: {
    '/api/share/**': ['./assets/fonts/**', './public/brand/derived/mark-clear.webp'],
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' }],
  },
  async headers() {
    const base = securityHeaders({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV === 'development',
      https: siteUrl.startsWith('https://') || Boolean(process.env.VERCEL),
    });
    return [
      { source: '/:path*', headers: base },
      { source: '/:locale/invite/:path*', headers: privatePathHeaders },
      { source: '/api/:path*', headers: privatePathHeaders },
    ];
  },
};

export default withNextIntl(nextConfig);
