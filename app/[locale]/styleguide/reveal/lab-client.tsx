'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { DuoStage } from '@/components/reveal/DuoStage';
import { momentFor } from '@/components/reveal/moments';
import type { RevealMember } from '@/components/reveal/Reveal';
import { RevealDialog } from '@/components/reveal/RevealDialog';
import { accentStyle } from '@/components/ui/accent';
import { buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { tierLabelKey } from '@/lib/engine/tier';
import type { Relationship } from '@/lib/types';

/** Satu skor per rentang tier (docs/naming.md). */
const SCORES = [95, 82, 64, 45, 20] as const;
const MODES: readonly Relationship[] = ['bestie', 'partner', 'rival', 'family'];
const A: RevealMember = { name: 'popcornpilot', look: { hair: 'curly', outfit: 'hoodie' }, signatureColor: '#ED7524' };
const B: RevealMember = { name: 'reelrosa', look: { hair: 'bob', outfit: 'cardigan' }, skinTone: '#8D5B3E', signatureColor: '#198294' };

/** Lab reveal (QA visual, bukan halaman produk): putar sel mana pun + lembar kontak 20 pose akhir. */
export function RevealLab() {
  const t = useTranslations();
  const [score, setScore] = useState<number>(82);
  const [mode, setMode] = useState<Relationship>('bestie');
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);

  return (
    <div className="flex flex-col gap-10" style={accentStyle(A.signatureColor, B.signatureColor)}>
      <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5">
        <fieldset>
          <legend className="mb-label">{t('revealLab.score')}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SCORES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={score === s}
                onClick={() => setScore(s)}
                className={cx(buttonClass(score === s ? 'primary' : 'secondary'), 'px-3')}
              >
                {s}% · {t(tierLabelKey(s, mode))}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-label">{t('revealLab.mode')}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cx(buttonClass(mode === m ? 'primary' : 'secondary'), 'px-3')}
              >
                {t(`relationship.${m}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <button
            type="button"
            className={buttonClass('blend')}
            onClick={() => {
              setRun((r) => r + 1);
              setOpen(true);
            }}
          >
            {t('revealLab.play')}
          </button>
        </div>
      </div>

      <section>
        <h2 className="font-display text-display-sm">{t('revealLab.grid')}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SCORES.flatMap((s) =>
            MODES.map((m) => {
              const pick = momentFor(s, m);
              return (
                <figure key={pick.cell} className="overflow-hidden rounded-card border border-line bg-surface">
                  <DuoStage cell={pick.cell} a={A} b={B} mode="still" />
                  <figcaption className="border-t border-line px-3 py-2 text-xs">
                    <span className="block text-text">{t('revealLab.cell', { score: s, mode: t(`relationship.${m}`) })}</span>
                    <span className="block text-muted">{t(pick.caption)}</span>
                  </figcaption>
                </figure>
              );
            }),
          )}
        </div>
      </section>

      <RevealDialog
        open={open}
        run={run}
        score={score}
        relationship={mode}
        a={A}
        b={B}
        you="a"
        onClose={() => setOpen(false)}
        onReplay={() => setRun((r) => r + 1)}
      />
    </div>
  );
}
