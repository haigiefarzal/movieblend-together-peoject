import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FilmDetailView } from '@/components/films/FilmDetailView';
import { filmDetail } from '@/lib/films/diary.server';
import { alsoWatched } from '@/lib/films/social.server';
import { getOwnProfile, requireUser } from '../../../_lib/session';

type Params = Promise<{ locale: string; tmdbId: string }>;

const ID = /^[1-9]\d{0,8}$/;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'films' });
  return { title: t('title'), robots: { index: false } };
}

/**
 * Detail film (privat): katalog TMDB + sinopsis + tontonan sendiri, plus "Juga nonton" (cuma orang dengan Rak Film
 * publik, lihat lib/films/social.server.ts). Penonton di bawah 18 nggak dapat bagian sosial sama sekali.
 */
export default async function FilmPage({ params }: { params: Params }) {
  const { locale, tmdbId } = await params;
  setRequestLocale(locale);
  if (!ID.test(tmdbId)) notFound();
  const user = await requireUser(locale, `/${locale}/films/${tmdbId}`);
  const id = Number(tmdbId);
  const [film, me, also] = await Promise.all([filmDetail(user.id, id, locale), getOwnProfile(user.id), alsoWatched(user.id, id)]);
  if (!film) notFound();
  const shelf = (me?.privacy as { shelf?: string } | null)?.shelf;
  return <FilmDetailView film={film} also={me?.isAdult ? also : null} shelfPublic={shelf === 'public'} />;
}
