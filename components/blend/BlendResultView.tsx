import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { BlendMemberCard, BlendPageData } from '@/app/[locale]/_lib/blend.server';
import { DuoStage, type StageMember } from '@/components/reveal/DuoStage';
import { momentFor } from '@/components/reveal/moments';
import { RevealGate } from '@/components/reveal/RevealGate';
import type { RevealMember } from '@/components/reveal/Reveal';
import { accentStyle } from '@/components/ui/accent';
import { Chip } from '@/components/ui/Chip';
import { tierLabelKey } from '@/lib/engine/tier';
import type { Shelves } from '@/lib/types';
import { BlendReasons, BlendSubScores } from './BlendInsights';
import { BlendLive, type LiveStatus } from './BlendLive';
import { BlendShelves } from './BlendShelves';
import { BlendStory } from './BlendStory';
import { DeleteBlend } from './DeleteBlend';
import { SHARE_TITLE_ID, SharePanel } from './SharePanel';
import { displayName, other, type Viewer } from './text';

export const RESULT_TITLE_ID = 'blend-title';

/** Loadout publik → bahan panggung (avatar pixel). */
export function stageMember(m: BlendMemberCard): RevealMember & StageMember {
  return {
    name: m.name,
    look: { hair: m.loadout.hair, outfit: m.loadout.outfit, pose: m.loadout.pose, equipped: m.loadout.equipped },
    skinTone: m.loadout.skinTone,
    signatureColor: m.signatureColor,
  };
}

/**
 * Halaman hasil Blend (B3 + B4). Urutan: kepala (skor, tier, pose akhir momen yang sama dengan reveal, tombol cerita /
 * reveal / share) → kenapa cocok → 4 rak (selalu tampil) → cara ngitung → share → hapus.
 * Server component; bagian hidup (rak, cerita, share) di client lewat <BlendLive>.
 */
export function BlendResultView({
  data,
  forcedReveal,
  fixture,
}: {
  data: BlendPageData;
  forcedReveal: boolean;
  /** Buat /styleguide/views: rak tetap, tanpa fetch / API. */
  fixture?: { status: LiveStatus; shelves: Shelves | null };
}) {
  const t = useTranslations();
  const a = stageMember(data.members.a);
  const b = stageMember(data.members.b);
  const handle = (side: 'a' | 'b') => displayName(t, data.members[side].name, side, data.you);
  // Di kalimat & kartu: diri sendiri = "Kamu", partner = @username (atau "Teman Blend-mu").
  const viewer: Viewer = {
    you: data.you,
    names: { a: data.you === 'a' ? t('reveal.you') : handle('a'), b: data.you === 'b' ? t('reveal.you') : handle('b') },
  };
  const partnerName = viewer.names[other(data.you)];
  const pick = momentFor(data.score, data.relationship);
  const insight = { reasons: data.result.reasons, personas: data.result.personas, sub: data.result.sub, confidence: data.result.confidence };

  return (
    <BlendLive blendId={data.id} initialShare={data.share} fixture={fixture}>
      <div className="flex flex-col gap-16 sm:gap-20" style={accentStyle(a.signatureColor, b.signatureColor)}>
        <header className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 text-center">
          <p className="text-sm text-muted">{t('reveal.duo', { a: handle('a'), b: handle('b') })}</p>
          <h1 id={RESULT_TITLE_ID} tabIndex={-1} className="flex flex-col items-center gap-3 outline-none">
            <span className="sr-only">{t('blendResult.srTitle', { score: data.score })}</span>
            <span aria-hidden className="mb-blend-text font-moment text-[clamp(5rem,26vw,9rem)] font-black leading-[0.85] tabular-nums">
              {data.score}
              <span className="text-[0.36em] text-ivory">%</span>
            </span>
            <span className="font-display text-display-sm text-ivory">{t(tierLabelKey(data.score, data.relationship))}</span>
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Chip>{t(`relationship.${data.relationship}`)}</Chip>
            <Chip>{t(`confidence.${data.result.confidence}`)}</Chip>
          </div>

          <figure className="mt-2 w-full overflow-hidden rounded-frame border border-line bg-surface">
            <DuoStage cell={pick.cell} a={a} b={b} mode="still" label={t('blendResult.stageAlt', { a: handle('a'), b: handle('b'), scene: t(pick.caption) })} />
            <figcaption className="border-t border-line px-4 py-3 text-center text-sm text-muted">{t(pick.caption)}</figcaption>
          </figure>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">
            <BlendStory
              score={data.score}
              relationship={data.relationship}
              insight={insight}
              members={{ a, b }}
              viewer={viewer}
              returnFocusTo={RESULT_TITLE_ID}
            />
            <RevealGate
              blendId={data.id}
              score={data.score}
              relationship={data.relationship}
              a={a}
              b={b}
              you={data.you}
              forced={forcedReveal}
              returnFocusTo={RESULT_TITLE_ID}
            />
            <a
              href={`#${SHARE_TITLE_ID}`}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-text"
            >
              {t('blendResult.jumpShare')}
            </a>
          </div>
        </header>

        <Section id="why" title={t('insights.title')} body={t('insights.body')}>
          <BlendReasons insight={insight} viewer={viewer} members={{ a, b }} />
        </Section>

        <BlendShelves viewer={viewer} />

        <Section id="how" title={t('insights.howTitle')} body={t('insights.howBody')}>
          <BlendSubScores insight={insight} />
        </Section>

        <section aria-labelledby={SHARE_TITLE_ID}>
          <SharePanel partnerName={partnerName} fixture={Boolean(fixture)} />
        </section>

        <DeleteBlend blendId={data.id} partnerName={partnerName} fixture={Boolean(fixture)} />
      </div>
    </BlendLive>
  );
}

function Section({ id, title, body, children }: { id: string; title: string; body?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className="scroll-mt-24">
      <header className="mb-5">
        <h2 id={`${id}-h`} className="font-display text-display-sm text-balance">
          {title}
        </h2>
        {body && <p className="mt-1.5 max-w-prose text-sm text-muted">{body}</p>}
      </header>
      {children}
    </section>
  );
}
