import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DashboardView } from '@/components/blend/DashboardView';
import { listBlends } from '@/lib/blend/list.server';
import { recentDiary } from '@/lib/films/diary.server';
import { tasteNeighbors } from '@/lib/films/social.server';
import { logError } from '@/lib/ops/log.server';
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
  // Film Saya + "Juga nonton" itu sampingan: tasteNeighbors gagal = kosong (dicatat), Beranda tetap jalan.
  const [me, blends, diary] = await Promise.all([
    getOwnProfile(user.id),
    listBlends(user.id),
    recentDiary(user.id).catch((e: unknown) => {
      logError('home.diary', e);
      return [];
    }),
  ]);
  // Syarat sama dengan database (film_taste_neighbors): 18+ dan terverifikasi. Di bawah 18: bagiannya nggak tampil.
  const neighbors = !me?.isAdult ? null : me.verified ? await tasteNeighbors(user.id) : 'verify';
  const shelf = (me?.privacy as { shelf?: string } | null)?.shelf;
  // Server component format tanggal pakai zona server kalau nggak dikasih; kirim zona pengguna eksplisit.
  return (
    <DashboardView
      me={me}
      blends={blends}
      timeZone={await viewerTimeZone(me?.timeZone)}
      lobby={process.env.LOBBY_ENABLED === 'true'}
      diary={diary}
      neighbors={neighbors}
      shelfPublic={shelf === 'public'}
    />
  );
}
