import { getFormatter, getTranslations } from 'next-intl/server';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';
import { DIARY_SORTS, type DiaryFilm, type DiarySort, type diaryStats } from '@/lib/films/diary';
import { FilmPoster, Heart, Stars } from './bits';

export interface DiaryPageData {
  /** Isi halaman ini (udah diurut & dipotong). */
  films: DiaryFilm[];
  sort: DiarySort;
  page: number;
  pages: number;
  stats: ReturnType<typeof diaryStats>;
}

const href = (sort: DiarySort, page = 1) => ({
  pathname: '/films',
  query: { ...(sort !== 'recent' ? { sort } : {}), ...(page > 1 ? { page: String(page) } : {}) },
});

/** Film Saya (privat): grid poster ala diary + rating & like sendiri. Server component (halaman asli + fixture). */
export async function DiaryView({ data }: { data: DiaryPageData }) {
  const t = await getTranslations();
  const format = await getFormatter();
  const { films, sort, page, pages, stats } = data;
  const rated = (r: number) => t('films.rated', { rating: format.number(r, { maximumFractionDigits: 1 }) });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-display-md">{t('films.title')}</h1>
          <p className="mt-2 text-sm text-muted">{t('films.private')}</p>
          {stats.total > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs uppercase tracking-wider text-subtle">
              <span>{t('films.count', { count: stats.total })}</span>
              {stats.average !== null && (
                <span className="flex items-center gap-1.5">
                  {t('films.average')}
                  <span className="text-text">★ {format.number(stats.average, { maximumFractionDigits: 1 })}</span>
                </span>
              )}
              {stats.liked > 0 && (
                <span className="flex items-center gap-1.5">
                  <Heart label={t('films.liked')} />
                  {stats.liked}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href="/start" className={buttonClass('ghost', 'whitespace-nowrap')}>
            {t('films.update')}
          </Link>
          <Link href="/blend/new" className={buttonClass('blend', 'whitespace-nowrap')}>
            <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
          </Link>
        </div>
      </header>

      {stats.total === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-card border border-dashed border-line p-6 sm:flex-row sm:items-center">
          <MotifSprite motif="magnifier" className="w-14 shrink-0" />
          <p className="flex-1 text-sm text-muted">{t('films.empty')}</p>
          <Link href="/start" className={buttonClass('primary')}>
            <ButtonLabel chevron>{t('films.emptyCta')}</ButtonLabel>
          </Link>
        </div>
      ) : (
        <>
          <nav aria-label={t('films.sortLabel')} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
            {DIARY_SORTS.map((s) => (
              <Link
                key={s}
                href={href(s)}
                aria-current={s === sort ? 'page' : undefined}
                className={cx(
                  'inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm transition-colors duration-150',
                  s === sort ? 'border-line-strong bg-surface-2 text-text' : 'border-transparent text-muted hover:text-text',
                )}
              >
                {t(`films.sort.${s}`)}
              </Link>
            ))}
          </nav>

          <ul className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6 sm:gap-x-3 md:grid-cols-8">
            {films.map((f, i) => (
              <li key={f.tmdbId} className="min-w-0">
                <Link href={`/films/${f.tmdbId}`} title={f.year ? `${f.title} (${f.year})` : f.title} className="group block rounded-[6px]">
                  <FilmPoster
                    title={f.title}
                    posterPath={f.posterPath}
                    size="w185"
                    sizes="(min-width: 768px) 120px, (min-width: 640px) 16vw, 24vw"
                    priority={i < 8}
                    className="transition-[box-shadow,transform] duration-150 group-hover:ring-2 group-hover:ring-text/70 group-focus-visible:ring-2 group-focus-visible:ring-text"
                  />
                  <span className="sr-only">
                    {f.title}
                    {f.year ? ` (${f.year})` : ''}
                  </span>
                </Link>
                <div className="mt-1 flex h-4 items-center gap-1 text-[11px]">
                  {f.rating !== null && <Stars rating={f.rating} label={rated(f.rating)} />}
                  {f.liked && <Heart label={t('films.liked')} />}
                  {f.watchCount > 1 && (
                    <span role="img" aria-label={t('films.rewatch', { count: f.watchCount })} className="leading-none text-subtle">
                      ↻
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <nav aria-label={t('films.pages')} className="flex items-center justify-between gap-3 border-t border-line pt-4">
              {page > 1 ? (
                <Link href={href(sort, page - 1)} className={buttonClass('secondary')}>
                  <ButtonLabel chevron="left">{t('films.prev')}</ButtonLabel>
                </Link>
              ) : (
                <span />
              )}
              <span className="font-mono text-xs text-subtle">{t('films.page', { page, pages })}</span>
              {page < pages ? (
                <Link href={href(sort, page + 1)} className={buttonClass('secondary')}>
                  <ButtonLabel chevron>{t('films.next')}</ButtonLabel>
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
