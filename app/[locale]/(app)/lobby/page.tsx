import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LobbyView } from '@/components/lobby/LobbyView';
import { buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { lobbyEnabled, NEXT_INVITE } from '@/lib/lobby/server/flag.server';
import { lobbyState } from '@/lib/lobby/server/lobby.server';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { requireUser } from '../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale });
  return { title: t('lobby.metaTitle'), robots: { index: false } };
}

/**
 * Lobi (B7, Orang B tiruan/haigie). Mati (404) selama `LOBBY_ENABLED` bukan `true`, sama dengan semua /api/lobby/*.
 * Keadaan awal dibaca server (fungsi yang sama dengan `GET /api/lobby`, batas `lobbyRead` yang sama), sisanya client.
 */
export default async function LobbyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!lobbyEnabled()) notFound();
  const user = await requireUser(locale, `/${locale}/lobby`);
  const verdict = await hitLimit('lobbyRead', user.id);
  if (!verdict.allowed) return <LobbyLimited />;
  const state = await lobbyState(user.id);

  return (
    <LobbyView
      initial={{ ...state, next: NEXT_INVITE }}
      self={user.id}
      locale={locale}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
    />
  );
}

async function LobbyLimited() {
  const t = await getTranslations();
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-display-md">{t('lobby.title')}</h1>
      <p className="text-muted">{t('error.rate_limited')}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/lobby" className={buttonClass('secondary')}>
          {t('common.retry')}
        </Link>
        <Link href="/blend/new" className={buttonClass('blend')}>
          {t('lobby.inviteFriend')}
        </Link>
      </div>
    </div>
  );
}
