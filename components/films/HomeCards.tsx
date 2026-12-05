import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { DiaryFilm } from '@/lib/films/diary';
import type { TasteNeighbor } from '@/lib/films/social.server';
import { FilmPoster, PersonLink, VerifyHint } from './bits';

/** Beranda: tontonan terakhir sendiri + link ke Film Saya. */
export async function DiaryStrip({ films, total }: { films: DiaryFilm[]; total: number }) {
  const t = await getTranslations();
  if (!films.length) return null;
  return (
    <section aria-labelledby="diary-strip-h">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="diary-strip-h" className="text-sm font-medium text-muted">
          {t('dashboard.diary.title')}
        </h2>
        <Link href="/films" className="text-sm text-muted underline-offset-4 hover:text-text hover:underline">
          {t('dashboard.diary.seeAll', { count: total })}
        </Link>
      </div>
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {films.slice(0, 8).map((f, i) => (
          <li key={f.tmdbId} className={i >= 4 ? 'hidden sm:block' : undefined}>
            <Link href={`/films/${f.tmdbId}`} title={f.title} className="group block rounded-[6px]">
              <FilmPoster
                title={f.title}
                posterPath={f.posterPath}
                size="w185"
                sizes="(min-width: 640px) 90px, 22vw"
                className="transition-shadow duration-150 group-hover:ring-2 group-hover:ring-text/70"
              />
              <span className="sr-only">{f.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Beranda: orang (Rak Film publik) yang nonton film yang sama, tanpa blend dulu. Cuma jumlah + contoh film; rating
 * mereka nggak pernah ada di sini. Dari sini ke profil publik orangnya (tempat tombol Ajak Blend).
 */
export async function NeighborsCard({ neighbors, shelfPublic }: { neighbors: TasteNeighbor[] | 'verify'; shelfPublic: boolean }) {
  const t = await getTranslations();
  return (
    <section aria-labelledby="neighbors-h" className="rounded-card border border-line bg-surface p-5">
      <h2 id="neighbors-h" className="font-display text-xl leading-tight">
        {t('dashboard.neighbors.title')}
      </h2>
      <p className="mt-1 max-w-md text-sm text-muted">{t('dashboard.neighbors.body')}</p>
      {neighbors === 'verify' ? (
        <VerifyHint />
      ) : neighbors.length ? (
        <ul className="mt-4 flex flex-col gap-1">
          {neighbors.map((n) => (
            <li key={n.username} className="flex items-center gap-3">
              <PersonLink person={n} detail={t('dashboard.neighbors.shared', { count: n.shared })} className="min-w-0 flex-1" />
              <span aria-hidden className="flex shrink-0 gap-1">
                {n.films.map((f) => (
                  <FilmPoster key={f.tmdbId} title={f.title} posterPath={f.posterPath} size="w185" sizes="32px" className="w-8 rounded-[3px]" />
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-card border border-dashed border-line p-4 text-sm text-muted">{t('dashboard.neighbors.empty')}</p>
      )}
      {neighbors !== 'verify' && !shelfPublic && (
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
  );
}
