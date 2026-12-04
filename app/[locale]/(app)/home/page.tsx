import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BlendRow } from '@/components/blend/BlendRow';
import { AvatarStage } from '@/components/identity/AvatarStage';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';
import { listBlends } from '@/lib/blend/list.server';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import { getOwnProfile, requireUser } from '../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'dashboard' });
  return { title: t('title'), robots: { index: false } };
}

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/home`);
  const [me, blends, t] = await Promise.all([getOwnProfile(user.id), listBlends(user.id), getTranslations()]);

  const done = blends.filter((b) => b.status === 'accepted');
  const sent = blends.filter((b) => b.status !== 'accepted');
  const needsSetup = !me || !me.verified || me.films === 0;
  const name = me?.verified ? me.username : null;
  const loadout = me?.loadout ?? DEFAULT_LOADOUT;

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_280px] md:gap-10">
      <div className="flex min-w-0 flex-col gap-8">
        <header>
          <h1 className="font-display text-display-md text-balance">{name ? t('dashboard.hello', { name }) : t('dashboard.helloNoName')}</h1>
          {me && me.films > 0 && <p className="mt-2 text-sm text-muted">{t('dashboard.films', { count: me.films })}</p>}
        </header>

        {needsSetup && (
          <section className="flex flex-col gap-4 rounded-card border border-line-strong bg-surface p-5 sm:flex-row sm:items-center">
            <MotifSprite motif="magnifier" className="w-14 shrink-0" />
            <div className="flex-1">
              <h2 className="text-base font-medium">{t('dashboard.setupTitle')}</h2>
              <p className="mt-1 text-sm text-muted">{t('dashboard.setupBody')}</p>
            </div>
            <Link href="/start" className={buttonClass('primary')}>
              <ButtonLabel chevron>{t('dashboard.setupCta')}</ButtonLabel>
            </Link>
          </section>
        )}

        <section className="mb-grain-local relative overflow-hidden rounded-card border border-line bg-surface p-5 sm:p-6">
          <div aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
          <h2 className="font-display text-display-sm">{t('dashboard.inviteTitle')}</h2>
          <p className="mt-2 max-w-md text-sm text-muted">{t('dashboard.inviteBody')}</p>
          <Link href="/blend/new" className={buttonClass('blend', 'mt-5')}>
            <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
          </Link>
        </section>

        <section aria-labelledby="blends-h">
          <h2 id="blends-h" className="mb-3 text-sm font-medium text-muted">
            {t('dashboard.blendsSection')}
          </h2>
          {done.length ? (
            <ul className="flex flex-col gap-2.5">
              {done.map((b) => (
                <BlendRow key={b.id} item={b} mySignature={me?.signatureColor ?? null} />
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-4 rounded-card border border-dashed border-line p-5">
              <MotifSprite motif="popcorn" className="w-12 shrink-0" />
              <p className="text-sm text-muted">{t('dashboard.empty')}</p>
            </div>
          )}
        </section>

        {sent.length > 0 && (
          <section aria-labelledby="sent-h">
            <h2 id="sent-h" className="mb-3 text-sm font-medium text-muted">
              {t('dashboard.pendingSection')}
            </h2>
            <ul className="flex flex-col gap-2.5">
              {sent.map((b) => (
                <BlendRow key={b.id} item={b} mySignature={me?.signatureColor ?? null} />
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
        <h2 className="text-sm font-medium text-muted">{t('dashboard.yourCharacter')}</h2>
        <AvatarStage loadout={loadout} signatureColor={me?.signatureColor} label={t('character.stillAlt')} />
        <div className="flex gap-2">
          <Link href="/wardrobe" className={buttonClass('secondary', 'flex-1')}>
            {t('dashboard.editCharacter')}
          </Link>
          {name && (
            <Link href={`/u/${name}`} className={buttonClass('ghost')}>
              {t('nav.profile')}
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
