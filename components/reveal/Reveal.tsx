'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useReducedMotion } from '@/components/character/useReducedMotion';
import { accentStyle, safeHex } from '@/components/ui/accent';
import { buttonClass, ButtonLabel } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { normalizeScore, tierLabelKey } from '@/lib/engine/tier';
import type { Relationship } from '@/lib/types';
import { fxTimes } from './choreography';
import { DuoStage, type StageMember } from './DuoStage';
import { Leader } from './Leader';
import { LightBackdrop } from './LightBackdrop';
import { momentFor } from './moments';
import { Odometer } from './Odometer';
import { TicketRain } from './TicketRain';
import { PHASE_AT, reached, revealAt, revealEvents, type RevealPhase, type RevealState } from './timeline';

export interface RevealMember extends StageMember {
  /** Username Letterboxd; null = disembunyiin / belum verifikasi. */
  name: string | null;
}

export interface RevealHandle {
  /** Lompat ke pose akhir (tombol Lewati / Escape). */
  skip(): void;
  isDone(): boolean;
}

export interface RevealProps {
  score: number;
  relationship: Relationship;
  a: RevealMember;
  b: RevealMember;
  /** Kamu yang mana (buat label "Kamu" kalau nama kosong). */
  you?: 'a' | 'b';
  /** Mulai langsung di akhir. prefers-reduced-motion / Save-Data selalu begini. */
  instant?: boolean;
  /** Tombol utama di akhir, mis. "Lihat Blend kalian". */
  primaryLabel?: string;
  onPrimary?: () => void;
  onClose: () => void;
  onReplay: () => void;
  /** id judul & deskripsi (dipasang ke aria-labelledby / aria-describedby dialog). */
  titleId: string;
  descId: string;
  ref?: Ref<RevealHandle>;
}

const DONE: RevealState = { phase: 'done', progress: 1, count: null };
/** Cadangan warna kalau user belum milih warna selera: ujung-ujung gradasi logo (docs/brand.md). */
const LOGO_A = '#ED7524';
const LOGO_B = '#198294';
/** Lebar panggung ikut tinggi layar biar skor + cap + panggung muat tanpa scroll (HP pendek sampai desktop). */
const STAGE_WIDTH = { width: 'clamp(220px, calc((100dvh - 30rem) * 1.5), 100%)' } as const;

/**
 * Reveal Blend 12 detik (B3, Orang B tiruan/haigie). Urutan di timeline.ts:
 * letterbox + kedip proyektor → pita film 3-2-1 → dua avatar jalan masuk, lampu dua warna naik → skor muter →
 * nama tier dicap (tierLabelKey) → momen berdua (docs/moments.md) + subtitle adegan → tombol.
 * Lewati / Escape / reduced motion → pose akhir diam. Rak nggak ditunggu: reveal cuma butuh skor.
 */
export function Reveal({ score: rawScore, relationship, a, b, you, instant, primaryLabel, onPrimary, onClose, onReplay, titleId, descId, ref }: RevealProps) {
  const t = useTranslations();
  const reduced = useReducedMotion();
  const score = normalizeScore(rawScore);
  const pick = momentFor(score, relationship);
  const [origin] = useState(() => performance.now());
  const [clock, setClock] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const still = skipped || !!instant || reduced === true;
  const rainAt = fxTimes(pick.cell, 'tickets').map((at) => at + PHASE_AT.enter)[0];

  useEffect(() => {
    if (still || reduced === null) return;
    const times = [...revealEvents(), ...(rainAt === undefined ? [] : [rainAt])];
    const timers = times.map((at) => window.setTimeout(() => setClock(at), Math.max(0, origin + at - performance.now())));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [still, reduced, origin, rainAt]);

  const state = still ? DONE : revealAt(clock);
  const done = state.phase === 'done';
  const at = (p: RevealPhase) => reached(state.phase, p);

  useImperativeHandle(ref, () => ({ skip: () => setSkipped(true), isDone: () => done }), [done]);

  const primaryRef = useRef<HTMLButtonElement>(null);
  const replayRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done) (primaryRef.current ?? replayRef.current ?? closeRef.current)?.focus({ preventScroll: true });
  }, [done]);

  const name = (side: 'a' | 'b') => {
    const m = side === 'a' ? a : b;
    if (m.name) return `@${m.name}`;
    return you === side ? t('reveal.you') : t('reveal.mate');
  };
  const tier = t(tierLabelKey(score, relationship));
  const scene = t(pick.caption);
  const colorA = safeHex(a.signatureColor) ?? LOGO_A;
  const colorB = safeHex(b.signatureColor) ?? LOGO_B;
  const light = at('score') ? 2 : at('enter') ? 1 : 0;

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-ink text-text" style={accentStyle(colorA, colorB)}>
      <h2 id={titleId} className="sr-only">
        {t('reveal.dialogLabel')}
      </h2>
      <p id={descId} className="sr-only">
        {t('reveal.srResult', { score, tier, a: name('a'), b: name('b'), scene })}
      </p>

      <header className={cx('relative z-20 flex min-h-16 shrink-0 items-center justify-between gap-4 bg-ink px-4 sm:min-h-[10vh] sm:px-8', !still && 'mb-rv-bar-top')}>
        <p className="min-w-0 truncate text-sm text-muted" aria-hidden>
          {at('enter') ? t('reveal.duo', { a: name('a'), b: name('b') }) : t('reveal.presents')}
        </p>
        <button ref={closeRef} type="button" onClick={done ? onClose : () => setSkipped(true)} className={buttonClass('ghost', 'shrink-0 px-3')}>
          {done ? t('reveal.close') : t('reveal.skip')}
        </button>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-4" aria-hidden>
        <LightBackdrop colorA={colorA} colorB={colorB} level={light} />
        {!still && state.count ? <Leader count={state.count} origin={origin + PHASE_AT.countdown} /> : null}
        {state.phase === 'enter' ? <span className="mb-rv-flash pointer-events-none absolute inset-0 z-10 bg-ivory" /> : null}

        <div className={cx('relative flex w-full max-w-[680px] flex-col items-center', state.phase === 'tier' && 'mb-rv-shake', !at('enter') && 'invisible')}>
          <p className={cx('text-sm text-muted [text-shadow:0_1px_0_var(--mb-ink)]', !at('score') && 'invisible')}>{t('reveal.matchLabel')}</p>
          <Odometer
            value={score}
            run={at('score')}
            still={still}
            className={cx('mt-1 text-[clamp(5rem,min(30vw,19vh),11rem)]', !at('score') && 'invisible')}
          />
          <div className="mt-3 flex h-14 items-center">
            {at('tier') ? <TierStamp label={tier} animate={!still} /> : null}
          </div>
          <DuoStage
            cell={pick.cell}
            a={a}
            b={b}
            mode={still ? 'still' : 'play'}
            origin={origin + PHASE_AT.enter}
            className="mt-1"
            style={STAGE_WIDTH}
          />
        </div>
      </div>

      <footer
        className={cx(
          'relative z-20 flex min-h-28 shrink-0 flex-col items-center justify-center gap-3 bg-ink px-4 py-4 sm:min-h-[13vh]',
          !still && 'mb-rv-bar-bottom',
        )}
      >
        <p className={cx('max-w-xl text-balance text-center text-base text-ivory sm:text-lg', !at('moment') && 'invisible')} aria-hidden>
          {scene}
        </p>
        {done ? (
          <div className={cx('flex flex-wrap justify-center gap-3', !still && 'mb-rv-in')}>
            {onPrimary ? (
              <button ref={primaryRef} type="button" onClick={onPrimary} className={buttonClass('blend')}>
                <ButtonLabel chevron>{primaryLabel}</ButtonLabel>
              </button>
            ) : null}
            {reduced ? null : (
              <button ref={replayRef} type="button" onClick={onReplay} className={buttonClass('secondary')}>
                {t('reveal.replay')}
              </button>
            )}
          </div>
        ) : null}
      </footer>

      {rainAt !== undefined && !still && clock >= rainAt ? <TicketRain /> : null}
    </div>
  );
}

/** Cap nama tier: bingkai gradasi blend, bayangan tinta keras (pixel), jatuh dari besar. */
function TierStamp({ label, animate }: { label: string; animate: boolean }) {
  return (
    <p
      className={cx('border-[3px] border-transparent px-4 py-2 font-display text-2xl leading-none text-ivory sm:text-3xl', animate && 'mb-rv-stamp')}
      style={{
        background: 'linear-gradient(var(--mb-charcoal), var(--mb-charcoal)) padding-box, var(--mb-blend) border-box',
        boxShadow: '4px 4px 0 var(--mb-ink)',
      }}
    >
      {label}
    </p>
  );
}
