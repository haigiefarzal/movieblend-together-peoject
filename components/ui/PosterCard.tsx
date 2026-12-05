import Image from 'next/image';
import type { ReactNode } from 'react';
import { cx } from './cx';

const TMDB_IMG = 'https://image.tmdb.org/t/p';

/** URL poster TMDB dari posterPath (`/abc.jpg`). Lebar w342 cukup buat kartu 2 kolom di HP retina. */
export function tmdbPoster(posterPath: string, size: 'w185' | 'w342' | 'w500' = 'w342'): string {
  return `${TMDB_IMG}/${size}${posterPath.startsWith('/') ? '' : '/'}${posterPath}`;
}

export function PosterSkeleton({ className, label }: { className?: string; label?: string }) {
  return (
    <div
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx(
        'aspect-[2/3] w-full rounded-card bg-surface',
        'bg-[linear-gradient(100deg,transparent_30%,rgb(240_239_237/0.06)_50%,transparent_70%)] bg-[length:200%_100%]',
        'animate-[mb-shimmer_1.6s_var(--mb-ease-dolly)_infinite]',
        className,
      )}
    />
  );
}

/**
 * Kartu poster 2:3 + judul + tahun. Blok dasar buat rak rekomendasi (B4), top 4, dan Rak Film.
 * `posterPath` kosong = skeleton berbentuk poster (rekomendasi tanpa poster dibuang di A3, jadi ini cuma buat loading).
 */
export function PosterCard({
  title,
  year,
  posterPath,
  href,
  meta,
  why,
  priority = false,
  sizes = '(min-width: 768px) 200px, 45vw',
  className,
}: {
  /** Judul tampil: letterboxdTitle kalau ada, kalau nggak judul TMDB. */
  title: string;
  /** 0 = tahun nggak diketahui (lihat PROGRESS). */
  year?: number;
  posterPath?: string | null;
  /** Link keluar, mis. letterboxdUrl(tmdbId). */
  href?: string;
  /** Slot chip (platform, rating). */
  meta?: ReactNode;
  /** Alasan rekomendasi yang udah diterjemahin (t(`recWhy.${key}`)). */
  why?: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const poster = posterPath ? (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-card bg-surface shadow-[0_12px_32px_-16px_rgb(0_0_0/0.8)] ring-1 ring-line">
      <Image
        src={tmdbPoster(posterPath)}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover transition-transform duration-[var(--mb-dur-2)] ease-dolly group-hover:scale-[1.03]"
      />
    </div>
  ) : (
    <PosterSkeleton />
  );

  const caption = (
    <div className="mt-2.5 space-y-1">
      <p className="line-clamp-2 text-sm leading-snug text-text">
        {title}
        {year ? <span className="ml-1.5 font-mono text-xs text-subtle">{year}</span> : null}
      </p>
      {why && <p className="line-clamp-2 text-xs leading-snug text-muted">{why}</p>}
    </div>
  );

  return (
    <article className={cx('group w-full', className)}>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="block rounded-card">
          {poster}
          {caption}
        </a>
      ) : (
        <>
          {poster}
          {caption}
        </>
      )}
      {meta && <div className="mt-2 flex flex-wrap gap-1.5">{meta}</div>}
    </article>
  );
}
