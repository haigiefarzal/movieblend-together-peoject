import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Font & logo kartu share dibaca pakai fs di route next/og; pastiin ikut ke output serverless.
  outputFileTracingIncludes: {
    '/api/share/**': ['./assets/fonts/**', './public/icons/icon-192.png'],
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' }],
  },
};

export default withNextIntl(nextConfig);
