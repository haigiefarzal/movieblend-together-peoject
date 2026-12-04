'use client';

import Image from 'next/image';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { hasPoster } from './shelves';
import { cx } from '@/components/ui/cx';
import type { Rec, RegionInfo, ShelfKey } from '@/lib/types';
import { filmTitle, filmYear, percent, recWhyText, type Side, type Viewer } from './text';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal ISO → tanggal lokal. Tanggal polos (YYYY-MM-DD) dibaca UTC biar nggak geser hari. */
export function useIsoDate() {
  const format = useFormatter();
  return (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return format.dateTime(d, { dateStyle: 'medium', timeZone: DATE_ONLY.test(iso) ? 'UTC' : undefined });
  };
}

/** Kode region ISO → nama negara sesuai bahasa UI (Intl). Kode aneh = kodenya. */
export function useRegionName() {
  const locale = useLocale();
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale], { type: 'region' });
  } catch {
    names = null;
  }
  return (code: string) => {
    try {
      return names?.of(code.toUpperCase()) ?? code;
    } catch {
      return code;
    }
  };
}

/** Region A dan B bisa sama: gabung, buang yang kosong. */
function uniqueRegions(list: readonly RegionInfo[]): RegionInfo[] {
  const seen = new Map<string, RegionInfo>();
  for (const r of list) {
    const key = r.region.toUpperCase();
    if (!seen.has(key) && (r.releaseDate || r.providers?.length)) seen.set(key, r);
  }
  return [...seen.values()];
}

/**
 * Kartu rekomendasi (docs/recs.md): poster, judul + tahun (judul Letterboxd kalau pernah di-log), alasan, sinopsis
 * dipotong 3 baris di UI, prediksi suka per orang, tanggal rilis + platform per region (label JustWatch), link Letterboxd.
 * `rank` cuma buat rak yang urutannya berarti (Tonton Bareng, diurut togetherScore).
 */
export function RecCard({
  rec,
  shelf,
  viewer,
  rank,
  priority = false,
}: {
  rec: Rec;
  shelf: Exclude<ShelfKey, 'seenTogether'>;
  viewer: Viewer;
  rank?: number;
  priority?: boolean;
}) {
  const t = useTranslations();
  const isoDate = useIsoDate();
  const regionName = useRegionName();
  // Jaga-jaga (rak udah disaring di <BlendLive>): kartu tanpa poster nggak pernah dirender (docs/recs.md).
  if (!hasPoster(rec)) return null;
  const title = filmTitle(rec.film);
  const year = filmYear(rec.film);
  const why = recWhyText(t, rec.why, viewer, { recommendedTo: rec.recommendedTo, formatDate: isoDate });
  const regions = uniqueRegions(rec.byRegion);
  const hasProviders = regions.some((r) => r.providers?.length);
  // Satu udah, satu belum: prediksi cuma buat yang belum nonton. Rak lain: dua-duanya.
  const sides: Side[] = shelf === 'oneHasSeen' && rec.recommendedTo ? [rec.recommendedTo] : ['a', 'b'];
  const meta = [year, rec.runtime ? t('recCard.runtime', { minutes: rec.runtime }) : null].filter(Boolean).join(' · ');

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-2">
        <Image
          src={tmdbPoster(rec.film.posterPath)}
          alt=""
          fill
          // Poster TMDB udah dalam ukuran pas (w342); nggak perlu dioptimasi ulang di server.
          unoptimized
          priority={priority}
          sizes="(min-width: 768px) 16rem, 72vw"
          className="object-cover"
        />
        {rank ? (
          <span className="absolute top-0 left-0 grid h-9 min-w-9 place-items-center rounded-br-[10px] bg-charcoal px-2 font-pixel text-3xl leading-none text-ivory">
            <span aria-hidden>{rank}</span>
            <span className="sr-only">{t('recCard.rank', { rank })}</span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <header>
          <h3 className="line-clamp-2 text-base leading-snug font-medium text-text">{title}</h3>
          {meta && <p className="mt-0.5 font-mono text-xs text-subtle">{meta}</p>}
        </header>

        <p className="border-l-2 border-[color:var(--mb-a)] pl-2.5 text-sm leading-snug text-text [border-image:linear-gradient(var(--mb-a),var(--mb-b))_1]">
          {why}
        </p>

        {rec.synopsis && <p className="line-clamp-3 text-sm leading-relaxed text-muted">{rec.synopsis}</p>}

        <dl className="flex flex-col gap-1 text-xs">
          {sides.map((side) => (
            <div key={side} className="flex items-center gap-2">
              <span aria-hidden className={cx('size-2 shrink-0 rounded-[2px]', side === 'a' ? 'bg-accent-a' : 'bg-accent-b')} />
              <dt className="min-w-0 flex-1 truncate text-muted">{viewer.names[side]}</dt>
              <dd className="font-mono text-text tabular-nums">
                <span aria-hidden>{percent(side === 'a' ? rec.forA : rec.forB)}%</span>
                <span className="sr-only">
                  {t('recCard.forPerson', { name: viewer.names[side], percent: percent(side === 'a' ? rec.forA : rec.forB) })}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        {regions.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-line pt-3 text-xs">
            <dl className="flex flex-col gap-1.5">
              {regions.map((r) => (
                <div key={r.region}>
                  <dt className="text-subtle">{regionName(r.region)}</dt>
                  <dd className="text-muted">
                    {[
                      r.releaseDate ? (shelf === 'comingSoon' ? t('recCard.opens', { date: isoDate(r.releaseDate) }) : isoDate(r.releaseDate)) : null,
                      r.providers?.length ? r.providers.join(', ') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              ))}
            </dl>
            {hasProviders && <p className="text-[0.7rem] text-subtle">{t('recCard.streamingSource')}</p>}
          </div>
        )}

        <a
          href={rec.letterboxdUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-control border border-line-strong text-sm text-text transition-colors hover:bg-surface-2"
        >
          {t('recCard.openInLetterboxd')}
          <ExternalIcon />
          <span className="sr-only">{t('common.opensNewTab')}</span>
        </a>
      </div>
    </article>
  );
}

export function RecCardSkeleton() {
  return (
    <div aria-hidden className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
      <div className="aspect-[2/3] w-full animate-[mb-shimmer_1.6s_var(--mb-ease-dolly)_infinite] bg-surface-2 bg-[linear-gradient(100deg,transparent_30%,rgb(240_239_237/0.06)_50%,transparent_70%)] bg-[length:200%_100%]" />
      <div className="flex flex-col gap-2.5 p-4">
        <span className="h-4 w-3/4 rounded bg-surface-2" />
        <span className="h-3 w-1/3 rounded bg-surface-2" />
        <span className="mt-1 h-3 w-full rounded bg-surface-2" />
        <span className="h-3 w-5/6 rounded bg-surface-2" />
      </div>
    </div>
  );
}

/** Panah keluar pixel 8 × 8. */
function ExternalIcon() {
  return (
    <svg viewBox="0 0 8 8" className="size-3" shapeRendering="crispEdges" aria-hidden>
      <path d="M4 0h4v4H7V2H6v1H5v1H4v1H3V4h1V3h1V2h1V1H4zM0 1h3v1H1v5h5V5h1v3H0z" fill="currentColor" />
    </svg>
  );
}
