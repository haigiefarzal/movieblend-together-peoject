import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProsePage, ProseSection, proseLink } from '@/components/nav/ProsePage';
import { MotifSprite } from '@/components/ui/MotifSprite';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'about' });
  return { title: t('metaTitle') };
}

/** About: atribusi TMDB + label JustWatch (CLAUDE.md), bukan afiliasi Letterboxd. Statis. */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('about');
  const ext = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className={proseLink}>
      {label}
    </a>
  );

  return (
    <ProsePage title={t('title')} lede={t('body')}>
      <ProseSection title={t('howTitle')}>
        <p>{t('letterboxd')}</p>
        <div className="flex gap-4 rounded-card border border-line bg-surface p-5">
          <MotifSprite motif="camera" className="w-10 shrink-0 self-start" />
          <div className="flex flex-col gap-2 text-sm leading-relaxed">
            <p>{t('tmdb')}</p>
            <p>{ext('https://www.themoviedb.org/', t('tmdbLink'))}</p>
          </div>
        </div>
        <p>
          {t('justwatch')} {ext('https://www.justwatch.com/', t('justwatchLink'))}
        </p>
      </ProseSection>
      <ProseSection title={t('fontsTitle')}>
        <p>{t('fonts')}</p>
      </ProseSection>
      <ProseSection title={t('teamTitle')}>
        <p>{t('team')}</p>
      </ProseSection>
    </ProsePage>
  );
}
