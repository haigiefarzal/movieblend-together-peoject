import { useFormatter, useTranslations } from 'next-intl';
import { normalizeScore } from '@/lib/engine/tier';
import { cx } from './cx';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tiket kenangan: nama berdua, kursi = skor, tanggal blend. Sobekan dibikin pakai CSS mask,
 * jadi bolongnya transparan beneran di latar apa pun (arang, poster, kartu share).
 * Tampilan ikut arah visual: Premiere = arang + garis gradasi, Box Office = kertas gading.
 */
export function TicketStub({
  nameA,
  nameB,
  score,
  date,
  timeZone,
  label,
  code,
  className,
}: {
  nameA: string;
  nameB: string;
  /** Skor blend → nomor kursi (dibulatkan sama seperti dial). */
  score: number;
  /** ISO date/datetime blend dibuat. */
  date: string;
  /** Zona waktu IANA dari Profile. Tanggal polos (YYYY-MM-DD) selalu dibaca UTC biar nggak geser hari. */
  timeZone?: string;
  /** Teks besar opsional, mis. nama tier dari tierLabel(). */
  label?: string;
  /** Kode pendek di sobekan, mis. potongan id blend. */
  code?: string;
  className?: string;
}) {
  const t = useTranslations('ticket');
  const format = useFormatter();
  const seat = normalizeScore(score);
  const when = format.dateTime(new Date(date), {
    dateStyle: 'medium',
    timeZone: DATE_ONLY.test(date) ? 'UTC' : timeZone,
  });

  return (
    <div
      className={cx(
        'relative isolate flex w-full max-w-md overflow-hidden rounded-card bg-ticket text-ticket-fg',
        '[--stub:6.5rem] [--notch:11px]',
        '[mask-composite:intersect] [-webkit-mask-composite:source-in]',
        '[mask-image:radial-gradient(circle_var(--notch)_at_calc(100%-var(--stub))_0,transparent_98%,#000),radial-gradient(circle_var(--notch)_at_calc(100%-var(--stub))_100%,transparent_98%,#000)]',
        className,
      )}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 mb-blend-bg" style={{ height: 'var(--mb-ticket-rule-size)' }} />
      <div className="min-w-0 flex-1 px-5 pt-5 pb-4">
        <p className="mb-label !text-ticket-muted">{t('admitTwo')}</p>
        <p className="mt-2 truncate font-display text-3xl leading-tight">
          {nameA} <span className="text-ticket-muted">×</span> {nameB}
        </p>
        {label && <p className="mt-1 truncate text-sm text-ticket-muted">{label}</p>}
        <dl className="mt-4 font-mono text-xs">
          <dt className="text-ticket-muted">{t('date')}</dt>
          <dd className="mt-0.5">{when}</dd>
        </dl>
      </div>
      <div className="flex w-[var(--stub)] shrink-0 flex-col items-center justify-center gap-1 border-l border-dashed border-current/25 px-2 py-4">
        <span className="font-mono text-[0.65rem] text-ticket-muted">{t('seat')}</span>
        <span className="font-mono text-4xl leading-none font-medium tabular-nums">{seat}</span>
        {code && <span className="mt-2 font-mono text-[0.6rem] tracking-widest text-ticket-muted">{code}</span>}
        <span
          aria-hidden
          className="mt-2 h-6 w-16 opacity-70 [background:repeating-linear-gradient(90deg,currentColor_0_1px,transparent_1px_3px,currentColor_3px_5px,transparent_5px_6px)]"
        />
      </div>
    </div>
  );
}
