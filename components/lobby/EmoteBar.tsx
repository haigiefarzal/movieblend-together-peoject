'use client';

import { useTranslations } from 'next-intl';
import { EMOTES, type Emote } from '@/lib/lobby/client/presence';
import { EMOTE_ICON } from '@/lib/lobby/client/render';
import { cx } from '@/components/ui/cx';

const LABEL: Record<Emote, 'wave' | 'highFive' | 'popcorn' | 'sit'> = { wave: 'wave', 'high-five': 'highFive', popcorn: 'popcorn', sit: 'sit' };
export const emoteLabelKey = (e: Emote) => `emotes.${LABEL[e]}` as const;

/** Ikon emote pixel yang sama dengan gelembung di kanvas (SVG, `currentColor` = tinta, aksen = warna selera). */
export function EmoteGlyph({ emote, accent, className }: { emote: Emote; accent: string; className?: string }) {
  const rows = EMOTE_ICON[emote];
  return (
    <svg viewBox={`0 0 ${rows[0]!.length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden className={className}>
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={ch === 'X' ? 'currentColor' : accent} />,
        ),
      )}
    </svg>
  );
}

/** Empat tombol emote (keycap). Semua umur boleh (kontrak A7). */
export function EmoteBar({ accent, disabled, onEmote, className }: { accent: string; disabled?: boolean; onEmote: (e: Emote) => void; className?: string }) {
  const t = useTranslations('lobby');
  return (
    <div role="group" aria-label={t('emotes.label')} className={cx('flex items-center gap-2', className)}>
      {EMOTES.map((e) => (
        <button
          key={e}
          type="button"
          aria-disabled={disabled || undefined}
          onClick={() => !disabled && onEmote(e)}
          title={t(emoteLabelKey(e))}
          className="mb-keycap grid size-12 place-items-center rounded-control border border-line-strong bg-surface-2 text-ivory transition-[filter,opacity] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text aria-disabled:opacity-50"
        >
          <EmoteGlyph emote={e} accent={accent} className="w-7" />
          <span className="sr-only">{t(emoteLabelKey(e))}</span>
        </button>
      ))}
    </div>
  );
}
