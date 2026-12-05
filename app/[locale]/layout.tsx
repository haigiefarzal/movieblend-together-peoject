import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { TimeZoneCookie } from '@/components/system/TimeZoneCookie';
import { DEFAULT_DIRECTION } from '@/components/ui/direction';
import { routing } from '@/i18n/routing';
import { siteVerification } from '@/lib/seo/site';
import { fontVariables } from '@/styles/fonts';
import '../globals.css';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#212830',
  colorScheme: 'dark',
  viewportFit: 'cover',
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: { default: t('title'), template: `%s · ${t('title')}` },
    description: t('description'),
    openGraph: {
      siteName: t('title'),
      title: t('title'),
      description: t('description'),
      images: [{ url: '/og/movieblend-og.png', width: 1200, height: 630, alt: t('ogAlt') }],
    },
    twitter: { card: 'summary_large_image' },
    verification: siteVerification(),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      data-direction={DEFAULT_DIRECTION}
      className={fontVariables}
    >
      <body className="mb-grain flex min-h-dvh flex-col antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <TimeZoneCookie />
      </body>
    </html>
  );
}
