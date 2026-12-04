import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BlendResultView } from '@/components/blend/BlendResultView';
import { loadBlendPage } from '../../../_lib/blend.server';
import { requireUser } from '../../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'blendResult' });
  return { title: t('metaTitle'), robots: { index: false }, referrer: 'no-referrer' };
}

/**
 * Hasil Blend (Orang B tiruan/haigie). Cuma anggota; selain itu 404 (sama dengan API, nggak bocorin blend-nya ada).
 * ?reveal=1 (habis setuju undangan) = reveal langsung main, halaman ditutup dari server biar nggak kedip.
 */
export default async function BlendPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, id }, query] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/blend/${encodeURIComponent(id)}`);
  const data = await loadBlendPage(id, user.id);
  if (!data) notFound();
  return <BlendResultView data={data} forcedReveal={query.reveal === '1'} />;
}
