import { useTranslations } from 'next-intl';
import { useId, type CSSProperties } from 'react';
import { normalizeScore, tierLabelKey } from '@/lib/engine/tier';
import type { BlendResult, Relationship } from '@/lib/types';
import { Chip } from './Chip';
import { cx } from './cx';

const R = 52;
const LENGTH = 2 * Math.PI * R;
/** Busur 300° (celah di bawah kayak dial), biar kebaca sebagai "meter", bukan donat. */
const ARC = LENGTH * (300 / 360);

/**
 * Dial skor: cincin gradasi A → B, angka serif besar, nama tier.
 * Skor dibulatkan sekali (normalizeScore), jadi angka & tier selalu sama.
 * Nama tier HANYA dari tierLabelKey(score, relationship) → t(key).
 */
export function ScoreDial({
  score,
  relationship,
  confidence,
  size = 220,
  animate = true,
  className,
}: {
  score: number;
  relationship: Relationship;
  confidence?: BlendResult['confidence'];
  size?: number;
  /** Isi cincin pelan dari 0 (mati otomatis di prefers-reduced-motion). */
  animate?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  const id = useId();
  const value = normalizeScore(score);
  const tier = t(tierLabelKey(value, relationship));
  const offset = ARC * (1 - value / 100);

  return (
    <figure
      className={cx('flex flex-col items-center gap-3', className)}
      style={{ width: size }}
      aria-label={t('scoreDial.aria', { score: value, tier })}
      role="img"
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="size-full rotate-[120deg]" aria-hidden>
          <defs>
            {/* SVG diputer 120°, jadi arah gradasi dibalik biar A (oranye) ada di awal busur. */}
            <linearGradient id={`${id}-g`} x1="1" y1="1" x2="0" y2="0">
              <stop offset="0%" style={{ stopColor: 'var(--mb-a)' }} />
              <stop offset="45%" style={{ stopColor: 'var(--mb-mid-1)' }} />
              <stop offset="70%" style={{ stopColor: 'var(--mb-mid-2)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--mb-b)' }} />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke="var(--mb-line)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${ARC} ${LENGTH}`}
          />
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke={`url(#${id}-g)`}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${ARC} ${LENGTH}`}
            strokeDashoffset={offset}
            style={
              animate
                ? ({
                    '--mb-dial-length': `${ARC}`,
                    animation: 'mb-dial-in var(--mb-dur-3) var(--mb-ease-dolly) both',
                  } as CSSProperties)
                : undefined
            }
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-display leading-none text-text tabular-nums"
            style={{ fontSize: size * 0.36 }}
          >
            {value}
            <span className="ml-0.5 align-top font-mono text-muted" style={{ fontSize: size * 0.08 }}>
              %
            </span>
          </span>
        </div>
      </div>
      <figcaption className="flex flex-col items-center gap-2 text-center">
        <span className="font-display text-2xl leading-tight text-text">{tier}</span>
        {confidence && <Chip>{t(`confidence.${confidence}`)}</Chip>}
      </figcaption>
    </figure>
  );
}
