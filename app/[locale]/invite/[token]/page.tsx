import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { InviteShell, InviteView, type InviteViewer } from '@/components/blend/InviteView';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { inviteToken } from '@/lib/blend/schemas';
import { inviteInfo } from '@/lib/blend/service';
import { track } from '@/lib/ops/track.server';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import { inviterCard } from '@/lib/profile/public.server';
import { clientIp } from '@/lib/security/ip';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { getOwnProfile, getSessionUser } from '../../_lib/session';
import { viewerTimeZone } from '../../_lib/timezone.server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'invite' });
  // Token di URL: jangan diindeks, jangan dibocorin lewat Referer.
  return { title: t('metaTitle'), robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

/**
 * Halaman undangan (publik, Orang B tiruan/haigie). Isinya cuma kartu pengundang (karakter + username terverifikasi),
 * nggak ada data film siapa pun sebelum setuju. Batas lihat per IP sama dengan API (`inviteView`).
 */
export default async function InvitePage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  if (!inviteToken.safeParse(token).success) notFound();

  const verdict = await hitLimit('inviteView', clientIp(await headers()));
  if (!verdict.allowed) {
    const t = await getTranslations('error');
    return (
      <InviteShell next={`/${locale}/invite/${token}`}>
        <p role="alert" className="text-sm text-muted">
          {t('rate_limited')}
        </p>
      </InviteShell>
    );
  }

  const info = await inviteInfo(supabaseBlendRepo(), token);
  if (!info) notFound();
  const [card, user] = await Promise.all([inviterCard(info.inviter.id), getSessionUser()]);
  const me = user ? await getOwnProfile(user.id).catch(() => null) : null;
  track('invite_viewed', null, { state: info.state });

  const viewer: InviteViewer = !user ? 'anon' : user.id === info.inviter.id ? 'own' : !me || me.films === 0 ? 'needsFilms' : 'ready';
  return (
    <InviteView
      locale={locale}
      token={token}
      state={info.state}
      expiresAt={info.expiresAt}
      inviter={{ name: info.inviter.username, verified: info.inviter.verified, loadout: card?.loadout ?? DEFAULT_LOADOUT }}
      viewer={viewer}
      timeZone={await viewerTimeZone(me?.timeZone)}
      email={user?.email ?? null}
    />
  );
}
