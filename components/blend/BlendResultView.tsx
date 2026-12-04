import { useTranslations } from 'next-intl';
import type { BlendMemberCard, BlendPageData } from '@/app/[locale]/_lib/blend.server';
import { DuoStage, type StageMember } from '@/components/reveal/DuoStage';
import { momentFor } from '@/components/reveal/moments';
import { RevealGate } from '@/components/reveal/RevealGate';
import type { RevealMember } from '@/components/reveal/Reveal';
import { accentStyle } from '@/components/ui/accent';
import { Chip } from '@/components/ui/Chip';
import { tierLabelKey } from '@/lib/engine/tier';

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
 * Halaman hasil Blend, kepala halaman (B3; B4 nambah cerita, alasan, 4 rak, share). Pose akhir momen yang sama dengan
 * reveal jadi "poster" hasil, biar dari reveal ke halaman nyambung.
 */
export function BlendResultView({ data, forcedReveal }: { data: BlendPageData; forcedReveal: boolean }) {
  const t = useTranslations();
  const a = stageMember(data.members.a);
  const b = stageMember(data.members.b);
  const name = (side: 'a' | 'b') => {
    const n = data.members[side].name;
    return n ? `@${n}` : data.you === side ? t('reveal.you') : t('reveal.mate');
  };
  const pick = momentFor(data.score, data.relationship);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8" style={accentStyle(a.signatureColor, b.signatureColor)}>
      <header className="flex flex-col items-center gap-5 text-center">
        <p className="text-sm text-muted">{t('reveal.duo', { a: name('a'), b: name('b') })}</p>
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
      </header>

      <figure className="overflow-hidden rounded-frame border border-line bg-surface">
        <DuoStage cell={pick.cell} a={a} b={b} mode="still" label={t('blendResult.stageAlt', { a: name('a'), b: name('b'), scene: t(pick.caption) })} />
        <figcaption className="border-t border-line px-4 py-3 text-center text-sm text-muted">{t(pick.caption)}</figcaption>
      </figure>

      <div className="flex justify-center">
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
      </div>
    </div>
  );
}
