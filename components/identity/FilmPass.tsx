'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { COSTUME_TRIAL_DAYS, type CostumeTrial } from '@/lib/items/trial';

/**
 * Kepala tab Film (kostum film, docs/film-costumes.md): "tiket" trial 14 hari + saldo koin.
 * Tiket: 14 sel pixel, satu per hari; yang nyala = sisa hari. Sobekan kanan = saldo koin + tombol Top up.
 * Angka hari & koin pakai mono (elemen tiket, CLAUDE.md › Skill).
 */
export function FilmPass({
  trial,
  coins,
  onTopUp,
  className,
}: {
  trial: CostumeTrial | null;
  coins: number;
  onTopUp: () => void;
  className?: string;
}) {
  const t = useTranslations('wardrobe.film');
  const format = useFormatter();
  const active = trial?.active === true;
  const left = active ? Math.min(COSTUME_TRIAL_DAYS, trial.daysLeft) : 0;
  const ends = trial ? format.dateTime(new Date(trial.endsAt), { dateStyle: 'medium' }) : null;

  return (
    <section
      aria-labelledby="film-pass-title"
      className={cx(
        'relative isolate flex flex-col overflow-hidden rounded-card border border-line-strong bg-surface sm:flex-row',
        '[--notch:10px]',
        className,
      )}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 mb-blend-bg" />
      <div className="min-w-0 flex-1 px-4 pb-4 pt-4 sm:px-5">
        <h3 id="film-pass-title" className="text-base font-semibold text-ivory">
          {active ? t('trialTitle') : t('trialOverTitle')}
        </h3>
        <p className="mt-1 text-sm text-muted">{active ? t('trialBody', { date: ends ?? '' }) : t('trialOverBody')}</p>
        {trial && (
          <div className="mt-3 flex items-center gap-3">
            <ol aria-hidden className="grid flex-1 grid-cols-[repeat(14,minmax(0,1fr))] gap-[3px]">
              {Array.from({ length: COSTUME_TRIAL_DAYS }, (_, i) => (
                <li key={i} className={cx('h-2.5 rounded-[2px]', i < left ? 'bg-accent-a' : 'bg-surface-2')} />
              ))}
            </ol>
            <p className="shrink-0 font-mono text-xs tabular-nums text-text">
              {active ? t('daysLeft', { count: left }) : t('ended')}
            </p>
          </div>
        )}
      </div>

      {/* Sobekan: garis putus-putus + dua lubang (mask). */}
      <div
        aria-hidden
        className="relative h-px shrink-0 border-t border-dashed border-line-strong sm:h-auto sm:w-px sm:border-l sm:border-t-0"
      />
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:w-48 sm:flex-col sm:items-stretch sm:justify-center sm:px-5">
        <p className="flex items-center gap-2">
          <PixelCoin className="size-5" />
          <span className="font-mono text-xl tabular-nums text-ivory">{format.number(coins)}</span>
          <span className="sr-only">{t('coinsLabel', { count: coins })}</span>
          <span aria-hidden className="text-xs text-muted">
            {t('coinsUnit')}
          </span>
        </p>
        <Button variant="secondary" onClick={onTopUp} className="sm:w-full">
          {t('topUp')}
        </Button>
      </div>
    </section>
  );
}

/** Koin pixel 9 × 9 (emas, lubang tengah ala token bioskop). Ikon, bukan teks. */
export function PixelCoin({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 9 9" className={className} shapeRendering="crispEdges" aria-hidden>
      <path d="M3 0h3v1h1v1h1v1h1v3H8v1H7v1H6v1H3V8H2V7H1V6H0V3h1V2h1V1h1z" fill="#8C6B1F" />
      <path d="M3 1h3v1h1v1h1v3H7v1H6v1H3V7H2V6H1V3h1V2h1z" fill="#E2B43A" />
      <path d="M3 2h2v1H3zM2 3h1v2H2z" fill="#F7DC8A" />
      <path d="M4 4h1v1H4z" fill="#8C6B1F" />
    </svg>
  );
}
