'use client';

import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { DuoStage, type StageMember } from '@/components/reveal/DuoStage';
import { LightBackdrop } from '@/components/reveal/LightBackdrop';
import { momentFor } from '@/components/reveal/moments';
import { Odometer } from '@/components/reveal/Odometer';
import { blendStorySlides, SLIDE_MS, slideKey, type StorySlide } from '@/components/story/slides';
import { StoryShell, type StoryShellSlide } from '@/components/story/StoryShell';
import { buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { motifFor } from '@/lib/share/templates/sprites';
import type { BlendResult, Relationship } from '@/lib/types';
import { duoPersonaText, fightRatings } from './BlendInsights';
import { useBlendLive } from './BlendLive';
import { filmTitle, reasonText, type Side, type Viewer } from './text';

const LOGO = { a: '#ED7524', b: '#198294' };
const BADGE_KEY = { 'in-sync': 'badge.inSync', 'biggest-fight': 'badge.biggestFight', telepathy: 'badge.telepathy' } as const;

export interface BlendStoryProps {
  score: number;
  relationship: Relationship;
  insight: Pick<BlendResult, 'reasons' | 'personas'>;
  members: Record<Side, StageMember>;
  viewer: Viewer;
  /** Judul halaman: fokus balik ke sini setelah cerita ditutup. */
  returnFocusTo: string;
}

/** Tombol "Putar cerita Blend" + cerita layar penuhnya (B4). */
export function BlendStory(props: BlendStoryProps) {
  const t = useTranslations();
  const { shelves, requestShare } = useBlendLive();
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  // Rak dibekukan pas cerita dibuka (atau diputar ulang): kalau rak baru jadi di tengah cerita, daftar slide nggak
  // boleh geser di bawah slide yang lagi dilihat (mis. lagi di ringkasan tiba-tiba lompat ke badge).
  const [storyShelves, setStoryShelves] = useState(shelves);
  const afterClose = useRef<(() => void) | null>(null);
  const slides = blendStorySlides({ score: props.score, relationship: props.relationship, shelves: open ? storyShelves : shelves });
  const start = () => {
    setStoryShelves(shelves);
    setRun((r) => r + 1);
  };

  // Aksi setelah dialog ketutup (fokus dibalikin browser dulu, baru kita pindahin): default ke judul halaman.
  const close = (then?: () => void) => {
    afterClose.current = then ?? (() => document.getElementById(props.returnFocusTo)?.focus());
    setOpen(false);
  };

  const built: StoryShellSlide[] = slides.map((s) => ({
    key: slideKey(s),
    durationMs: SLIDE_MS[s.kind],
    srText: srText(t, s, props),
    backdrop: <Backdrop slide={s} members={props.members} />,
    content: (
      <SlideContent
        slide={s}
        {...props}
        onShare={() => close(() => requestShare('story'))}
        onReplay={start}
        onDone={() => close()}
      />
    ),
  }));

  return (
    <>
      <button
        type="button"
        onClick={() => {
          start();
          setOpen(true);
        }}
        className={buttonClass('blend')}
      >
        <StoryIcon />
        {t('story.open')}
      </button>
      <StoryShell
        key={run}
        open={open}
        onClose={() => close()}
        onClosed={() => {
          afterClose.current?.();
          afterClose.current = null;
        }}
        label={t('story.label')}
        header={t('reveal.duo', { a: props.viewer.names.a, b: props.viewer.names.b })}
        slides={built}
      />
    </>
  );
}

function srText(t: ReturnType<typeof useTranslations>, s: StorySlide, p: BlendStoryProps): string {
  switch (s.kind) {
    case 'score':
      return t('blendResult.srTitle', { score: s.score });
    case 'tier':
      return `${t('story.tierLead')} ${t(s.tierKey)}`;
    case 'reason':
      return `${t(`insights.${s.which}`)}: ${reasonText(t, p.insight.reasons[s.which], p.viewer)}`;
    case 'personas':
      return `${t('story.personasTitle')} ${p.viewer.names.a}: ${t(`persona.${p.insight.personas.a}`)}. ${p.viewer.names.b}: ${t(`persona.${p.insight.personas.b}`)}. ${t('insights.together')}: ${duoPersonaText(t, p.insight.personas)}.`;
    case 'badges':
      return `${t('story.badgesTitle')} ${s.items.map((w) => (w.badge ? `${t(BADGE_KEY[w.badge])}: ${filmTitle(w.film)}` : '')).join('. ')}`;
    case 'tonight':
      return `${t('story.tonightTitle')} ${s.recs.map((r, i) => `${i + 1}. ${filmTitle(r.film)}`).join(', ')}`;
    case 'summary':
      return `${t('story.summaryTitle')} ${t('blendResult.srTitle', { score: s.score })}. ${t(s.tierKey)}.`;
  }
}

/** Gaya jeda masuk per elemen (pakai kelas mb-story-rise / mb-story-pop). */
const delay = (ms: number): CSSProperties => ({ ['--d' as string]: `${ms}ms` });

function Backdrop({ slide, members }: { slide: StorySlide; members: Record<Side, StageMember> }) {
  const a = members.a.signatureColor ?? LOGO.a;
  const b = members.b.signatureColor ?? LOGO.b;
  if (slide.kind === 'score' || slide.kind === 'summary') return <LightBackdrop colorA={a} colorB={b} level={2} stars={false} />;
  if (slide.kind === 'reason' || slide.kind === 'personas') return <LightBackdrop colorA={a} colorB={b} level={1} stars={false} />;
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5" aria-hidden>
      <div className="mb-stripes h-[5px]" />
    </div>
  );
}

function Lead({ children, d = 0 }: { children: ReactNode; d?: number }) {
  return (
    <p className="mb-story-rise text-[clamp(1rem,4.6cqw,1.35rem)] text-ivory/85" style={delay(d)}>
      {children}
    </p>
  );
}

function SlideContent({
  slide,
  score,
  relationship,
  insight,
  members,
  viewer,
  onShare,
  onReplay,
  onDone,
}: BlendStoryProps & { slide: StorySlide; onShare: () => void; onReplay: () => void; onDone: () => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const frame = 'flex flex-1 flex-col justify-center gap-6 px-[7cqw] pb-[10cqw]';

  switch (slide.kind) {
    case 'score':
      return (
        <div className={cx(frame, 'items-center text-center')}>
          <Lead>{t('story.scoreLead')}</Lead>
          <ScoreRoll value={slide.score} />
          <Lead d={1800}>{t('story.scoreTail')}</Lead>
        </div>
      );

    case 'tier': {
      const pick = momentFor(score, relationship);
      return (
        <div className={cx(frame, 'items-center text-center')}>
          <Lead>{t('story.tierLead')}</Lead>
          <h2 className="mb-story-pop font-display text-[clamp(2.5rem,14cqw,4.75rem)] leading-[0.95] text-balance text-ivory" style={delay(250)}>
            {t(slide.tierKey)}
          </h2>
          <div className="mb-story-rise w-full overflow-hidden rounded-frame border border-ivory/15 bg-ink/40" style={delay(700)}>
            <DuoStage cell={pick.cell} a={members.a} b={members.b} mode="still" />
          </div>
          <p className="mb-story-rise text-sm text-ivory/80" style={delay(1000)}>
            {t(pick.caption)}
          </p>
        </div>
      );
    }

    case 'reason': {
      const ref = insight.reasons[slide.which];
      const fight = slide.which === 'differ' ? fightRatings(insight.reasons.differ) : null;
      const sharedGenre = insight.reasons.match.key === 'reason.match.sharedGenre' ? String(insight.reasons.match.params?.genre ?? '') : null;
      const motif =
        slide.which === 'match'
          ? motifFor({ sharedGenre, personas: [insight.personas.a, insight.personas.b, insight.personas.duo] })
          : slide.which === 'differ'
            ? 'bolt'
            : 'wand';
      return (
        <div className={frame}>
          <Lead>{t(`insights.${slide.which}`)}</Lead>
          {fight ? (
            <>
              <h2 className="mb-story-rise font-display text-[clamp(2.25rem,11cqw,3.75rem)] leading-[1.02] text-balance text-ivory" style={delay(200)}>
                {fight.title}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {(['a', 'b'] as const).map((side, i) => (
                  <div
                    key={side}
                    className={cx('mb-story-pop rounded-card border-2 bg-ink/50 p-4', side === 'a' ? 'border-accent-a' : 'border-accent-b')}
                    style={delay(700 + i * 300)}
                  >
                    <p className="truncate text-xs text-ivory/75">{viewer.names[side]}</p>
                    <p className="font-moment text-[clamp(2rem,12cqw,3.5rem)] leading-none font-black text-ivory">
                      {format.number(fight[side], { maximumFractionDigits: 1 })}
                      <span className="text-[0.5em]">★</span>
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <h2 className="mb-story-rise font-display text-[clamp(2.25rem,11cqw,3.75rem)] leading-[1.02] text-balance text-ivory" style={delay(200)}>
              {reasonText(t, ref, viewer)}
            </h2>
          )}
          <MotifSprite motif={motif} className="mb-story-pop mt-2 w-[22cqw] self-end" />
        </div>
      );
    }

    case 'personas':
      return (
        <div className={frame}>
          <Lead>{t('story.personasTitle')}</Lead>
          <ul className="flex flex-col gap-3">
            {(['a', 'b'] as const).map((side, i) => (
              <li key={side} className="mb-story-rise flex items-center gap-4 rounded-card bg-ink/55 p-3" style={delay(250 + i * 350)}>
                <PixelAvatar
                  {...members[side].look}
                  skinTone={members[side].skinTone}
                  signatureColor={members[side].signatureColor}
                  headshot
                  still
                  className={cx('size-16 shrink-0 rounded-full border-2 bg-surface-2', side === 'a' ? 'border-accent-a' : 'border-accent-b')}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs text-ivory/75">{viewer.names[side]}</p>
                  <p className="font-display text-[clamp(1.5rem,7cqw,2.25rem)] leading-tight text-ivory">{t(`persona.${insight.personas[side]}`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mb-story-pop text-center" style={delay(1200)}>
            <p className="text-sm text-ivory/80">{t('story.togetherLead')}</p>
            <p className="mb-blend-text font-display text-[clamp(2.25rem,12cqw,4rem)] leading-none">{duoPersonaText(t, insight.personas)}</p>
          </div>
        </div>
      );

    case 'badges':
      return (
        <div className={frame}>
          <Lead>{t('story.badgesTitle')}</Lead>
          <ul className="flex flex-col gap-3">
            {slide.items.map((w, i) => (
              <li key={w.film.tmdbId} className="mb-story-rise flex items-center gap-4" style={delay(250 + i * 350)}>
                <div className="relative aspect-[2/3] w-[18cqw] shrink-0 overflow-hidden rounded-[6px] bg-surface-2">
                  {w.film.posterPath ? <Image src={tmdbPoster(w.film.posterPath, 'w185')} alt="" fill unoptimized sizes="6rem" className="object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  {w.badge && <p className="mb-blend-text font-display text-[clamp(1.25rem,6cqw,1.75rem)] leading-tight">{t(BADGE_KEY[w.badge])}</p>}
                  <p className="line-clamp-2 text-[clamp(1rem,4.6cqw,1.25rem)] leading-snug text-ivory">{filmTitle(w.film)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      );

    case 'tonight':
      return (
        <div className={frame}>
          <Lead>{t('story.tonightTitle')}</Lead>
          <div className="flex items-end justify-center gap-[3cqw]">
            {slide.recs.map((r, i) => (
              <div
                key={r.film.tmdbId}
                className={cx('mb-story-pop relative aspect-[2/3] overflow-hidden rounded-[8px] bg-surface-2 ring-1 ring-ivory/15', i === 0 ? 'w-[38cqw]' : 'w-[24cqw]')}
                style={{ ...delay(300 + i * 250), order: i === 0 ? 2 : i === 1 ? 1 : 3 }}
              >
                <Image src={tmdbPoster(r.film.posterPath)} alt="" fill unoptimized sizes="40vw" className="object-cover" />
                <span className="absolute top-0 left-0 grid h-[9cqw] min-w-[9cqw] place-items-center rounded-br-[8px] bg-charcoal px-1 font-pixel text-[7cqw] leading-none text-ivory">
                  {i + 1}
                </span>
              </div>
            ))}
          </div>
          {slide.recs[0] && (
            <p className="mb-story-rise text-center font-display text-[clamp(1.5rem,7.5cqw,2.5rem)] leading-tight text-balance text-ivory" style={delay(1100)}>
              {filmTitle(slide.recs[0].film)}
            </p>
          )}
        </div>
      );

    case 'summary':
      return (
        <div className={cx(frame, 'gap-5')}>
          <div className="mb-story-rise flex flex-col gap-4 rounded-frame border border-ivory/15 bg-ink/75 p-5" style={delay(100)}>
            <p className="truncate text-sm text-ivory/80">{t('reveal.duo', { a: viewer.names.a, b: viewer.names.b })}</p>
            <p className="mb-blend-text font-moment text-[clamp(4rem,26cqw,8rem)] leading-[0.85] font-black tabular-nums">
              {slide.score}
              <span className="text-[0.34em] text-ivory">%</span>
            </p>
            <p className="font-display text-[clamp(1.75rem,9cqw,3rem)] leading-none text-ivory">{t(slide.tierKey)}</p>
            <dl className="grid gap-2 border-t border-ivory/15 pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ivory/70">{t('story.duoLabel')}</dt>
                <dd className="text-right text-ivory">{duoPersonaText(t, insight.personas)}</dd>
              </div>
              {slide.topPick && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ivory/70">{t('story.pickLabel')}</dt>
                  <dd className="line-clamp-2 text-right text-ivory">{filmTitle(slide.topPick)}</dd>
                </div>
              )}
            </dl>
            <div aria-hidden className="mb-stripes h-[5px]" />
          </div>
          <div className="mb-story-rise flex flex-col gap-2" style={delay(400)}>
            <button type="button" onClick={onShare} className={buttonClass('blend', 'w-full')}>
              {t('story.share')}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onReplay} className={buttonClass('secondary')}>
                {t('story.replay')}
              </button>
              <button type="button" onClick={onDone} className={buttonClass('primary')}>
                {t('common.done')}
              </button>
            </div>
          </div>
        </div>
      );
  }
}

/** Skor muter (odometer dari reveal), mulai sebentar setelah slide kebuka. Reduced motion = langsung angka akhir. */
function ScoreRoll({ value }: { value: number }) {
  const [run, setRun] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      setRun(true);
    }, 150);
    return () => window.clearTimeout(id);
  }, []);
  return <Odometer value={value} run={run} still={still} className="text-[clamp(6rem,36cqw,11rem)]" />;
}

/** Ikon cerita pixel: tiga kartu bertumpuk. */
function StoryIcon() {
  return (
    <svg viewBox="0 0 8 8" className="size-3.5" shapeRendering="crispEdges" aria-hidden>
      <path d="M0 1h2v6H0zM3 0h5v8H3zM4 1v6h3V1z" fill="currentColor" />
    </svg>
  );
}
