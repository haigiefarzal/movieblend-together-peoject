import { getFormatter, getTranslations } from 'next-intl/server';
import { AvatarStage } from '@/components/identity/AvatarStage';
import { PublicHeader } from '@/components/nav/PublicHeader';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { SceneBackdrop } from '@/components/ui/SceneBackdrop';
import { Link } from '@/i18n/navigation';
import type { PublicLoadout } from '@/lib/profile/public';
import { InviteResponse } from './InviteResponse';
import { AccountLine } from '@/components/nav/AccountLine';

export type InviteState = 'pending' | 'expired' | 'accepted' | 'declined';
/** Siapa yang lagi buka: belum login, pengundangnya sendiri, belum punya film, atau siap setuju. */
export type InviteViewer = 'anon' | 'own' | 'needsFilms' | 'ready';

export interface InviteViewProps {
  locale: string;
  token: string;
  state: InviteState;
  expiresAt: string;
  inviter: { name: string | null; verified: boolean; loadout: PublicLoadout };
  viewer: InviteViewer;
  timeZone?: string | null;
  /** Email akun yang lagi login (pagar login CSRF: yang setuju = akun ini). */
  email?: string | null;
}

/** Tampilan halaman undangan (dipakai halaman asli + fixture /styleguide/views). Tanpa data film siapa pun. */
export async function InviteView({ locale, token, state, expiresAt, inviter, viewer, timeZone, email = null }: InviteViewProps) {
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);
  const self = `/${locale}/invite/${token}`;
  const startHref = `/start?next=${encodeURIComponent(self)}`;
  const name = inviter.verified ? inviter.name : null;

  return (
    <InviteShell next={self} signedIn={viewer !== 'anon'}>
      <div className="grid gap-8 md:grid-cols-[260px_1fr] md:gap-12">
        <AvatarStage loadout={inviter.loadout} label={t('character.stillAlt')} className="mx-auto w-full max-w-[220px] md:max-w-none" />
        <div className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-3">
            {name && (
              <Chip tone="neutral" className="w-fit">
                {t('invite.verified')}
              </Chip>
            )}
            <h1 className="font-display text-display-md text-balance">{name ? t('invite.fromName', { name }) : t('invite.fromSomeone')}</h1>
            <p className="max-w-prose text-sm leading-relaxed text-muted">{t('invite.body')}</p>
          </header>

          {state === 'pending' ? (
            <>
              <p className="flex max-w-prose gap-2.5 text-sm leading-relaxed">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-[1px] bg-accent-b" />
                {t('invite.privacy')}
              </p>
              {viewer !== 'anon' && <AccountLine email={email} next={self} />}
              {viewer === 'anon' ? (
                <Link href={`/login?next=${encodeURIComponent(self)}`} className={buttonClass('blend', 'w-fit')}>
                  <ButtonLabel chevron>{t('invite.signInToAccept')}</ButtonLabel>
                </Link>
              ) : viewer === 'own' ? (
                <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">{t('invite.ownInvite')}</p>
              ) : viewer === 'needsFilms' ? (
                <div className="flex flex-col gap-3 rounded-card border border-line-strong bg-surface p-5">
                  <p className="text-sm">{t('invite.needsFilms')}</p>
                  <Link href={startHref} className={buttonClass('primary', 'w-fit')}>
                    <ButtonLabel chevron>{t('invite.needsFilmsCta')}</ButtonLabel>
                  </Link>
                </div>
              ) : (
                <InviteResponse token={token} inviterName={name} startHref={startHref} />
              )}
              <p className="font-mono text-xs text-subtle">
                {t('invite.expires', { date: format.dateTime(new Date(expiresAt), { dateStyle: 'medium', timeZone: timeZone ?? undefined }) })}
              </p>
            </>
          ) : (
            <Closed state={state} signedIn={viewer !== 'anon'} />
          )}
        </div>
      </div>
    </InviteShell>
  );
}

async function Closed({ state, signedIn }: { state: Exclude<InviteState, 'pending'>; signedIn: boolean }) {
  const t = await getTranslations();
  const copy = {
    expired: ['invite.expiredTitle', 'invite.expiredBody', 'hourglass'],
    accepted: ['invite.usedTitle', 'invite.usedBody', 'popcorn'],
    declined: ['invite.declinedTitle', 'invite.declinedBody', 'rain'],
  } as const;
  const [title, body, motif] = copy[state];
  const home = state === 'accepted' && signedIn;
  return (
    <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-center">
      <MotifSprite motif={motif} className="w-12 shrink-0" />
      <div className="flex-1">
        <h2 className="text-base font-medium">{t(title)}</h2>
        <p className="mt-1 text-sm text-muted">{t(body)}</p>
      </div>
      <Link href={home ? '/home' : '/blend/new'} className={buttonClass('secondary')}>
        {home ? t('start.toHome') : t('invite.sendOwn')}
      </Link>
    </section>
  );
}

export function InviteShell({
  children,
  next,
  signedIn = false,
  scene = false,
}: {
  children: React.ReactNode;
  next: string;
  signedIn?: boolean;
  /** Latar adegan bioskop di atas halaman (profil publik). */
  scene?: boolean;
}) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col">
      {scene && <SceneBackdrop />}
      <PublicHeader signedIn={signedIn} next={next} />
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-12">{children}</div>
      <SiteFooter />
    </main>
  );
}
