'use client';

import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { cx } from '@/components/ui/cx';
import type { SharedWatch } from '@/lib/types';
import { filmTitle, filmYear, type Side, type Viewer } from './text';

const BADGE_KEY = { 'in-sync': 'badge.inSync', 'biggest-fight': 'badge.biggestFight', telepathy: 'badge.telepathy' } as const;
const BADGE_HINT = { 'in-sync': 'seen.inSyncHint', 'biggest-fight': 'seen.biggestFightHint', telepathy: 'seen.telepathyHint' } as const;
export const SEEN_PAGE = 12;

/**
 * Rak "Udah Ditonton Berdua" (docs/recs.md): film ber-badge dulu (Paling Kompak, Paling Berantem, Telepati) jadi kartu
 * besar, sisanya daftar ringkas dengan nilai masing-masing, dipaginasi. Cuma tampil ke dua anggota (rating di sini
 * boleh; kartu share yang nggak pernah bawa rating).
 */
export function SeenTogether({ items, viewer }: { items: SharedWatch[]; viewer: Viewer }) {
  const t = useTranslations();
  const [shown, setShown] = useState(SEEN_PAGE);
  // Badge bisa nempel di banyak film (semua yang nilainya sama = Paling Kompak): kartu besar cuma satu per jenis,
  // sisanya masuk daftar dengan label badge kecil.
  const featured = (['telepathy', 'biggest-fight', 'in-sync'] as const)
    .map((b) => items.find((w) => w.badge === b))
    .filter((w): w is SharedWatch => Boolean(w));
  const rest = items.filter((w) => !featured.includes(w));
  const visible = rest.slice(0, shown);
  const left = rest.length - visible.length;

  return (
    <div className="flex flex-col gap-4">
      {featured.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {featured.map((w) => (
            <li key={w.film.tmdbId} className="flex gap-3 rounded-card border border-line bg-surface p-3">
              <Poster film={w.film} className="w-16" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {w.badge && (
                  <p className="text-xs">
                    <span className="mb-blend-text font-medium">{t(BADGE_KEY[w.badge])}</span>
                    <span className="sr-only">: </span>
                  </p>
                )}
                <p className="line-clamp-2 text-sm leading-snug font-medium">
                  {filmTitle(w.film)}
                  {filmYear(w.film) ? <span className="ml-1.5 font-mono text-xs font-normal text-subtle">{filmYear(w.film)}</span> : null}
                </p>
                {w.badge && <p className="text-xs leading-snug text-muted">{t(BADGE_HINT[w.badge])}</p>}
                <Ratings watch={w} viewer={viewer} className="mt-auto" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {visible.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {visible.map((w) => (
            <li key={w.film.tmdbId} className="flex items-center gap-3 px-3 py-2.5">
              <Poster film={w.film} className="w-9" />
              <p className="min-w-0 flex-1 text-sm leading-snug">
                <span className="line-clamp-2">
                  {filmTitle(w.film)}
                  {filmYear(w.film) ? <span className="ml-1.5 font-mono text-xs text-subtle">{filmYear(w.film)}</span> : null}
                </span>
                {w.badge && <span className="mt-0.5 block text-xs text-muted">{t(BADGE_KEY[w.badge])}</span>}
              </p>
              <Ratings watch={w} viewer={viewer} compact />
            </li>
          ))}
        </ul>
      )}

      {left > 0 && (
        <button
          type="button"
          onClick={() => setShown((n) => n + SEEN_PAGE * 2)}
          className="inline-flex h-11 items-center justify-center self-start rounded-control border border-line-strong px-5 text-sm text-text transition-colors hover:bg-surface-2"
        >
          {t('seen.more', { count: left })}
        </button>
      )}
    </div>
  );
}

function Poster({ film, className }: { film: SharedWatch['film']; className?: string }) {
  return (
    <div className={cx('relative aspect-[2/3] shrink-0 overflow-hidden rounded-[6px] bg-surface-2', className)}>
      {film.posterPath ? <Image src={tmdbPoster(film.posterPath, 'w185')} alt="" fill unoptimized sizes="4rem" className="object-cover" /> : null}
    </div>
  );
}

/** Nilai A & B: titik warna orangnya + bintang. Belum dinilai = "–". */
function Ratings({ watch, viewer, compact, className }: { watch: SharedWatch; viewer: Viewer; compact?: boolean; className?: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const value = (side: Side) => (side === 'a' ? watch.ratingA : watch.ratingB);
  const shown = (side: Side) => {
    const r = value(side);
    return r === undefined ? '–' : `${format.number(r, { maximumFractionDigits: 1 })}★`;
  };
  const spoken = (side: Side) => {
    const r = value(side);
    return r === undefined
      ? t('seen.notRated', { name: viewer.names[side] })
      : t('seen.rated', { name: viewer.names[side], rating: format.number(r, { maximumFractionDigits: 1 }) });
  };

  return (
    <p className={cx('flex shrink-0 gap-3 font-mono text-xs tabular-nums', compact ? '' : 'flex-wrap', className)}>
      {(['a', 'b'] as const).map((side) => (
        <span key={side} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cx('size-2 rounded-[2px]', side === 'a' ? 'bg-accent-a' : 'bg-accent-b')} />
          {!compact && (
            <span aria-hidden className="max-w-[7rem] truncate font-sans text-muted">
              {viewer.names[side]}
            </span>
          )}
          <span aria-hidden className="text-text">
            {shown(side)}
          </span>
          <span className="sr-only">{spoken(side)}</span>
        </span>
      ))}
    </p>
  );
}
