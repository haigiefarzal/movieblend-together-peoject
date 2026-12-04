import { useFormatter, useTranslations } from 'next-intl';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import type { StageMember } from '@/components/reveal/DuoStage';
import { cx } from '@/components/ui/cx';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { motifFor } from '@/lib/share/templates/sprites';
import type { BlendResult, SubScores } from '@/lib/types';
import { reasonText, type Side, type Viewer } from './text';

type Insight = Pick<BlendResult, 'reasons' | 'personas' | 'sub' | 'confidence'>;

/** Teks persona duo: `same` = "Double {persona}" pakai persona A. */
export function duoPersonaText(t: (k: string, v?: Record<string, string>) => string, personas: BlendResult['personas']): string {
  return personas.duo === 'same' ? t('duoPersona.same', { persona: t(`persona.${personas.a}`) }) : t(`duoPersona.${personas.duo}`);
}

/** Nilai di "Paling Berantem" (reason.differ.biggestFight): angka valid 0.5–5 aja. */
export function fightRatings(ref: BlendResult['reasons']['differ']): { a: number; b: number; title: string } | null {
  if (ref.key !== 'reason.differ.biggestFight') return null;
  const a = Number(ref.params?.ratingA);
  const b = Number(ref.params?.ratingB);
  const title = String(ref.params?.title ?? '');
  const ok = (x: number) => Number.isFinite(x) && x >= 0.5 && x <= 5;
  return ok(a) && ok(b) && title ? { a, b, title } : null;
}

/**
 * "Kenapa kalian cocok" (B4): tiga alasan dari mesin skor (ketemu di mana, beda di mana, fakta lucu) + persona A / duo / B.
 * Semua teks dari key i18n + parameter (lib/engine/reasons.ts), ditulis dari sudut pandang yang baca.
 */
export function BlendReasons({ insight, viewer, members }: { insight: Insight; viewer: Viewer; members: Record<Side, StageMember> }) {
  const t = useTranslations();
  const format = useFormatter();
  // Rating ikut format angka locale (id: 3,5; en: 3.5).
  const stars = (r: number) => format.number(r, { maximumFractionDigits: 1 });
  const { reasons, personas } = insight;
  const fight = fightRatings(reasons.differ);
  const sharedGenre = reasons.match.key === 'reason.match.sharedGenre' ? String(reasons.match.params?.genre ?? '') : null;
  const motif = motifFor({ sharedGenre, personas: [personas.a, personas.b, personas.duo] });

  return (
    <div className="flex flex-col gap-6">
      <ul className="grid gap-3 md:grid-cols-3">
        <li className="relative flex flex-col gap-3 overflow-hidden rounded-card border border-line bg-surface p-5">
          <span aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-sm text-muted">{t('insights.match')}</h3>
            <MotifSprite motif={motif} className="-mt-1 w-9 shrink-0" />
          </div>
          <p className="font-display text-2xl leading-tight text-balance">{reasonText(t, reasons.match, viewer)}</p>
        </li>

        <li className="relative flex flex-col gap-3 overflow-hidden rounded-card border border-line bg-surface p-5">
          <span aria-hidden className="absolute inset-x-0 top-0 flex h-1">
            <span className="flex-1 bg-accent-a" />
            <span className="w-1.5" />
            <span className="flex-1 bg-accent-b" />
          </span>
          <h3 className="text-sm text-muted">{t('insights.differ')}</h3>
          {fight ? (
            <>
              <p className="font-display text-2xl leading-tight text-balance">{fight.title}</p>
              <dl className="mt-auto grid grid-cols-2 gap-2">
                {(['a', 'b'] as const).map((side) => (
                  <div key={side} className={cx('rounded-control border px-3 py-2', side === 'a' ? 'border-accent-a/60' : 'border-accent-b/70')}>
                    <dt className="truncate text-xs text-muted">{viewer.names[side]}</dt>
                    <dd className="font-mono text-xl leading-tight tabular-nums">
                      <span aria-hidden>{stars(fight[side])}★</span>
                      <span className="sr-only">{t('seen.rated', { name: viewer.names[side], rating: stars(fight[side]) })}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="font-display text-2xl leading-tight text-balance">{reasonText(t, reasons.differ, viewer)}</p>
          )}
        </li>

        <li className="relative flex flex-col gap-3 overflow-hidden rounded-card border border-line bg-surface p-5">
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[repeating-linear-gradient(90deg,var(--mb-ivory)_0_6px,transparent_6px_10px)] opacity-60" />
          <h3 className="text-sm text-muted">{t('insights.fun')}</h3>
          <p className="font-display text-2xl leading-tight text-balance">{reasonText(t, reasons.fun, viewer)}</p>
        </li>
      </ul>

      <div>
        <h3 className="mb-3 text-sm font-medium text-text">{t('insights.personas')}</h3>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          <PersonaTile member={members.a} side="a" name={viewer.names.a} label={t(`persona.${personas.a}`)} />
          <li className="relative flex flex-col items-center justify-center gap-2 rounded-card p-3 text-center sm:p-4">
            <span
              aria-hidden
              className="mb-blend-bg absolute inset-0 rounded-card p-px [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]"
            />
            <span className="text-xs text-muted">{t('insights.together')}</span>
            <span className="font-display text-lg leading-tight text-balance sm:text-xl">{duoPersonaText(t, personas)}</span>
          </li>
          <PersonaTile member={members.b} side="b" name={viewer.names.b} label={t(`persona.${personas.b}`)} />
        </ul>
      </div>
    </div>
  );
}

function PersonaTile({ member, side, name, label }: { member: StageMember; side: Side; name: string; label: string }) {
  return (
    <li className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface p-3 text-center sm:p-4">
      <PixelAvatar
        {...member.look}
        skinTone={member.skinTone}
        signatureColor={member.signatureColor}
        headshot
        still
        className={cx('size-14 rounded-full border-2 bg-surface-2 sm:size-16', side === 'a' ? 'border-accent-a' : 'border-accent-b')}
      />
      <span className="w-full truncate text-xs text-muted">{name}</span>
      <span className="font-display text-base leading-tight text-balance sm:text-lg">{label}</span>
    </li>
  );
}

const SUB_KEYS = ['R', 'O', 'D'] as const;

/** 0..1 → 0..100 bulat, aman buat NaN. */
export function subValue(x: number | undefined): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
  return Math.round(Math.min(1, Math.max(0, x)) * 100);
}

/**
 * "Cara kami ngitung" (B4): tiga sub-skor mesin (docs/engine.md) apa adanya, plus artinya dalam bahasa biasa.
 * Sengaja nggak dikasih label "bagus/jelek": R punya titik tengah (0,5 = belum ada pola), O memang kecil buat semua orang.
 */
export function BlendSubScores({ insight }: { insight: Insight }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-5">
      <ul className="grid gap-3 md:grid-cols-3">
        {SUB_KEYS.map((key) => (
          <SubMeter key={key} k={key} value={subValue((insight.sub as SubScores)[key])} />
        ))}
      </ul>
      <div className="rounded-card border border-line p-4 text-sm">
        <p className="font-medium text-text">{t(`confidence.${insight.confidence}`)}</p>
        <p className="mt-1 text-muted">{t(`insights.confidenceBody.${insight.confidence}`)}</p>
        <p className="mt-3 text-xs text-subtle">{t('insights.mixNote')}</p>
      </div>
    </div>
  );
}

function SubMeter({ k, value }: { k: (typeof SUB_KEYS)[number]; value: number }) {
  const t = useTranslations('insights.sub');
  const id = `sub-${k}`;
  return (
    <li className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="text-sm font-medium">
          {t(`${k}.label`)}
        </h3>
        <span className="font-mono text-sm tabular-nums text-text">
          {value}
          <span className="text-subtle">/100</span>
        </span>
      </div>
      <div
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="relative h-2.5 overflow-hidden rounded-[3px] bg-surface-2"
      >
        <span className="mb-blend-bg absolute inset-y-0 left-0" style={{ width: `${value}%` }} />
        {k === 'R' && <span aria-hidden className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-ivory/70" />}
      </div>
      <p className="text-xs leading-relaxed text-muted">{t(`${k}.body`)}</p>
    </li>
  );
}
