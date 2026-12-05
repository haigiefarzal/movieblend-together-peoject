import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DiaryView } from '@/components/films/DiaryView';
import { diaryStats, paginate, parsePage, parseSort, sortDiary } from '@/lib/films/diary';
import { diaryFilms } from '@/lib/films/diary.server';
import { requireUser } from '../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'films' });
  return { title: t('title'), robots: { index: false } };
}

/** Film Saya: semua tontonan sendiri (privat, cuma pemiliknya; dibaca pakai sesi user + RLS). */
export default async function FilmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ sort?: string | string[]; page?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/films`);
  const sp = await searchParams;
  const sort = parseSort(sp.sort);
  const all = await diaryFilms(user.id);
  const { items, page, pages } = paginate(sortDiary(all, sort, locale), parsePage(sp.page));
  return <DiaryView data={{ films: items, sort, page, pages, stats: diaryStats(all) }} />;
}
