import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { Link } from '@/i18n/navigation';
import { RevealLab } from './lab-client';
import { notFound } from 'next/navigation';
import { styleguideEnabled } from '../gate';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'revealLab' });
  return { title: t('metaTitle'), robots: { index: false } };
}

export default function RevealLabPage({ params }: { params: Promise<{ locale: string }> }) {
  if (!styleguideEnabled()) notFound(); // lab mati di produksi (gate.ts)
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations('revealLab');
  const s = useTranslations('styleguide');

  return (
    <main className="mx-auto max-w-6xl px-5 pt-10 pb-24">
      <Link href="/styleguide" className="mb-label underline underline-offset-4">
        {s('title')}
      </Link>
      <h1 className="mt-3 font-display text-display-md">{t('title')}</h1>
      <p className="mt-3 max-w-prose text-sm text-muted">{t('lede')}</p>
      <div className="mt-8">
        <RevealLab />
      </div>
    </main>
  );
}
