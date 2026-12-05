import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { Link } from '@/i18n/navigation';
import type { FilmDetail } from '@/lib/films/diary.server';
import type { FilmPerson } from '@/lib/films/social.server';
import { letterboxdUrl } from '@/lib/recs/together';
import { genreSlug } from '@/lib/tmdb/genres';
import { FilmPoster, Heart, PersonLink, Stars, VerifyHint } from './bits';

export interface AlsoWatched {
  people: FilmPerson[];
  total: number;
}

/** Nama negara/bahasa sesuai locale (Intl, bukan teks hardcode). Kode aneh = kodenya apa adanya. */
function displayName(locale: string, type: 'region' | 'language', code: string): string {
  try {
    return new Intl.DisplayNames([locale], { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Detail satu film (Film Saya, privat): data katalog TMDB + sinopsis sesuai bahasa + tontonan sendiri, plus "Juga nonton"
 * (orang dengan Rak Film publik). `also`: 'hidden' = bagian sosial nggak tampil (penonton di bawah 18 / film belum ditonton),
 * 'verify' = ajak verifikasi username dulu.
 */
export async function FilmDetailView({ film, also, shelfPublic }: {
  film: FilmDetail;
  also: AlsoWatched | 'verify' | 'hidden';
  shelfPublic: boolean;
}) {
  const t = await getTranslations();
  const format = await getFormatter();
  const locale = await getLocale();
  const genres = film.genreIds.map(genreSlug).filter((g): g is string => Boolean(g));
  const facts = [
    film.runtime ? t('films.detail.runtime', { minutes: film.runtime }) : null,
    ...film.countries.slice(0, 3).map((c) => displayName(locale, 'region', c)),
    film.originalLanguage ? t('films.detail.language', { name: displayName(locale, 'language', film.originalLanguage) }) : null,
  ].filter((f): f is string => Boolean(f));
  const watch = film.watch;

  return (
    <div className="flex flex-col gap-8">
      <Link href="/films" className={buttonClass('ghost', 'self-start px-3')}>
        <ButtonLabel chevron="left">{t('films.detail.back')}</ButtonLabel>
      </Link>

      <article className="relative isolate overflow-hidden rounded-card border border-line bg-surface">
        {film.posterPath && (
          // Latar: poster yang sama diburamin + digelapin (pengganti backdrop, nggak ada request gambar baru selain ukuran kecil).
          <div aria-hidden className="absolute inset-0 -z-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tmdbPoster(film.posterPath, 'w185')} alt="" className="size-full scale-125 object-cover opacity-30 blur-2xl" />
            <div className="absolute inset-0 bg-gradient-to-b from-surface/40 via-surface/80 to-surface" />
          </div>
        )}
        <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,200px)_1fr] sm:gap-8 sm:p-8">
          <div className="mx-auto w-1/2 max-w-[200px] sm:w-full">
            <FilmPoster
              title={film.title}
              posterPath={film.posterPath}
              size="w500"
              sizes="(min-width: 640px) 200px, 50vw"
              priority
              className="shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9)]"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <header>
              <h1 className="font-display text-display-md text-balance">
                {film.title}
                {film.year ? <span className="ml-3 align-middle font-mono text-base text-muted">{film.year}</span> : null}
              </h1>
              {film.originalTitle && <p className="mt-1 text-sm text-subtle">{film.originalTitle}</p>}
              {film.directors.length > 0 && (
                <p className="mt-2 text-sm text-muted">{t('films.detail.directedBy', { names: format.list(film.directors.slice(0, 3)) })}</p>
              )}
            </header>

            {genres.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label={t('films.detail.genres')}>
                {genres.map((g) => (
                  <li key={g}>
                    <Chip tone="neutral" className="capitalize">
                      {t(`genre.${g}` as 'genre.action')}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}

            <p className="max-w-prose text-sm leading-relaxed text-text/90">{film.overview ?? t('films.detail.noOverview')}</p>

            <dl className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-subtle">
              {facts.length > 0 && (
                <div>
                  <dt className="sr-only">{t('films.detail.facts')}</dt>
                  <dd>{facts.join(' · ')}</dd>
                </div>
              )}
              {film.voteAverage !== null && (film.voteCount ?? 0) > 0 && (
                <div className="flex gap-1.5">
                  <dt>{t('films.detail.tmdbRating')}</dt>
                  <dd className="text-text">
                    {format.number(film.voteAverage, { maximumFractionDigits: 1 })}/10
                    <span className="ml-1.5 text-subtle">({t('films.detail.votes', { count: film.voteCount ?? 0 })})</span>
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex flex-wrap gap-2 pt-1">
              <a href={letterboxdUrl(film.tmdbId)} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
                {t('films.detail.letterboxd')}
              </a>
              <a href={`https://www.themoviedb.org/movie/${film.tmdbId}`} target="_blank" rel="noopener noreferrer" className={buttonClass('ghost')}>
                {t('films.detail.tmdb')}
              </a>
            </div>
          </div>
        </div>
      </article>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section aria-labelledby="diary-h" className="rounded-card border border-line bg-surface p-5">
          <h2 id="diary-h" className="text-sm font-medium text-muted">
            {t('films.detail.yourDiary')}
          </h2>
          {watch ? (
            <div className="mt-3 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-lg">
                {watch.rating !== null ? (
                  <Stars rating={watch.rating} label={t('films.rated', { rating: format.number(watch.rating, { maximumFractionDigits: 1 }) })} />
                ) : (
                  <span className="text-sm text-muted">{t('films.notRated')}</span>
                )}
                {watch.liked && <Heart label={t('films.liked')} />}
              </div>
              {watch.watchedOn && (
                <p className="font-mono text-xs text-subtle">
                  {t('films.detail.watchedOn', {
                    date: format.dateTime(new Date(`${watch.watchedOn}T00:00:00Z`), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
                  })}
                </p>
              )}
              {watch.watchCount > 1 && <p className="font-mono text-xs text-subtle">{t('films.rewatch', { count: watch.watchCount })}</p>}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">{t('films.detail.notInDiary')}</p>
          )}
          <Link href="/blend/new" className={buttonClass('blend', 'mt-5 w-full')}>
            <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
          </Link>
        </section>

        {also !== 'hidden' && (
          <section aria-labelledby="also-h" className="rounded-card border border-line bg-surface p-5">
            <h2 id="also-h" className="font-display text-xl leading-tight">
              {t('films.also.title')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('films.also.body')}</p>
            {also === 'verify' ? (
              <VerifyHint />
            ) : also.people.length ? (
              <ul className="mt-4 grid gap-1 sm:grid-cols-2">
                {also.people.map((p) => (
                  <li key={p.username} className="min-w-0">
                    <PersonLink person={p} detail={t('films.also.seeProfile')} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-card border border-dashed border-line p-4 text-sm text-muted">{t('films.also.empty')}</p>
            )}
            {also !== 'verify' && also.total > also.people.length && (
              <p className="mt-3 font-mono text-xs text-subtle">{t('films.also.more', { count: also.total - also.people.length })}</p>
            )}
            {also !== 'verify' && !shelfPublic && (
              <p className="mt-4 text-xs text-subtle">
                {t.rich('films.also.youHidden', {
                  link: (chunks) => (
                    <Link href="/settings" className="underline underline-offset-2 hover:text-text">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
