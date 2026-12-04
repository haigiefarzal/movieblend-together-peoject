import { getTranslations } from 'next-intl/server';
import { InviteShell } from '@/components/blend/InviteView';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';
import { tierLabelKey } from '@/lib/engine/tier';
import { SHARE_FORMATS } from '@/lib/share/render/formats';
import type { Relationship } from '@/lib/types';

/**
 * Halaman publik kartu Blend (/b/[id], B4): yang dilihat orang dari link yang dibagikan. Isinya cuma kartu share
 * (yang memang publik: skor, tier, poster, tanpa rating) + ajakan bikin Blend sendiri. Rak & rating tetap privat.
 */
export async function PublicBlendView({
  locale,
  score,
  relationship,
  names,
  cardSrc,
  signedIn,
}: {
  locale: string;
  score: number;
  relationship: Relationship;
  names: { a: string | null; b: string | null } | null;
  /** URL kartu format post; null = fixture styleguide (tanpa API). */
  cardSrc: string | null;
  signedIn: boolean;
}) {
  const t = await getTranslations();
  const tier = t(tierLabelKey(score, relationship));
  const duo = names?.a && names.b ? t('reveal.duo', { a: `@${names.a}`, b: `@${names.b}` }) : t('publicBlend.anonDuo');
  const { width, height } = SHARE_FORMATS.post;

  return (
    <InviteShell next={`/${locale}/blend/new`} signedIn={signedIn}>
      <div className="grid items-center gap-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:gap-14">
        <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-card border border-line bg-surface md:order-2 md:max-w-none" style={{ aspectRatio: `${width} / ${height}` }}>
          {cardSrc ? (
            // eslint-disable-next-line @next/next/no-img-element -- PNG dari /api/share (di-cache CDN), bukan aset statis
            <img src={cardSrc} alt={t('publicBlend.cardAlt', { duo, score, tier })} width={width} height={height} className="absolute inset-0 size-full object-cover" />
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <MotifSprite motif="popcorn" className="w-16" />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted">{duo}</p>
          <h1 className="flex flex-col gap-2">
            <span className="mb-blend-text font-moment text-[clamp(4rem,18vw,7rem)] leading-[0.85] font-black tabular-nums">
              {score}
              <span className="text-[0.36em] text-ivory">%</span>
            </span>
            <span className="sr-only">{t('blendResult.srTitle', { score })}. </span>
            <span className="font-display text-display-sm text-ivory">{tier}</span>
          </h1>
          <p className="max-w-md text-base text-muted">{t('publicBlend.lede')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href={signedIn ? '/blend/new' : `/login?next=${encodeURIComponent(`/${locale}/blend/new`)}`} className={buttonClass('blend')}>
              <ButtonLabel chevron>{t('publicBlend.cta')}</ButtonLabel>
            </Link>
            <Link href="/" className={buttonClass('ghost')}>
              {t('publicBlend.how')}
            </Link>
          </div>
          <p className="text-xs text-subtle">{t('publicBlend.privacy')}</p>
        </div>
      </div>
    </InviteShell>
  );
}
