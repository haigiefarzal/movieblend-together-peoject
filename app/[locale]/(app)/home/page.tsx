import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DashboardView } from '@/components/blend/DashboardView';
import { listBlends } from '@/lib/blend/list.server';
import { getOwnProfile, requireUser } from '../../_lib/session';
import { viewerTimeZone } from '../../_lib/timezone.server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'dashboard' });
  return { title: t('title'), robots: { index: false } };
}

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/home`);
  const [me, blends] = await Promise.all([getOwnProfile(user.id), listBlends(user.id)]);
  // Server component format tanggal pakai zona server kalau nggak dikasih; kirim zona pengguna eksplisit.
  return <DashboardView me={me} blends={blends} timeZone={await viewerTimeZone(me?.timeZone)} lobby={process.env.LOBBY_ENABLED === 'true'} />;
}
