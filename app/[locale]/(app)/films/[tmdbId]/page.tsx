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
 * publik, lihat lib/films/social.server.ts). Penonton di bawah 18 / film yang belum dia tonton: bagian sosial nggak tampil.
 */
export default async function FilmPage({ params }: { params: Params }) {
  const { locale, tmdbId } = await params;
  setRequestLocale(locale);
  if (!ID.test(tmdbId)) notFound();
  const user = await requireUser(locale, `/${locale}/films/${tmdbId}`);
  const id = Number(tmdbId);
  const [film, me] = await Promise.all([filmDetail(user.id, id, locale), getOwnProfile(user.id)]);
  if (!film) notFound();
  const shelf = (me?.privacy as { shelf?: string } | null)?.shelf;
  // Syarat sama dengan database (film_also_watched): 18+, terverifikasi, film ini ada di diary sendiri.
  const social = !me?.isAdult || !film.watch ? 'hidden' : !me.verified ? 'verify' : await alsoWatched(user.id, id);
  return <FilmDetailView film={film} also={social} shelfPublic={shelf === 'public'} />;
}
