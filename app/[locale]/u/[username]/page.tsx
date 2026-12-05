import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { InviteShell } from '@/components/blend/InviteView';
import { ProfileView, type ProfileViewer } from '@/components/identity/ProfileView';
import { publicEnv } from '@/lib/env';
import { guardedProfile, usable } from '../../_lib/public-guard.server';
import { getOwnProfile, getSessionUser } from '../../_lib/session';

type Params = Promise<{ locale: string; username: string }>;

const USERNAME = /^[A-Za-z0-9_]{1,30}$/;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, username } = await params;
  const t = await getTranslations({ locale });
  // Batas dicek dulu (sama dengan halaman): kena batas / nggak ada = metadata umum, tanpa data profil.
  const profile = USERNAME.test(username) ? await guardedProfile(username) : null;
  if (!usable(profile)) return { title: t('notFound.metaTitle'), robots: { index: false } };
  const title = t('profile.metaTitle', { name: `@${profile.username}` });
  const description = t('profile.metaDescription', { persona: t(`persona.${profile.persona}`) });
  // Profil dibagikan lewat link; nggak didaftarin ke mesin pencari (pengguna bisa < 18).
  return { title, description, robots: { index: false, follow: true }, openGraph: { title, description, type: 'profile' }, twitter: { card: 'summary', title, description } };
}

/**
 * Profil publik (Orang B tiruan/haigie, B5). Boleh tanpa login. Username harus terverifikasi (A5), selain itu 404.
 * Batas lihat per IP pakai bucket `publicProfile` (sama dengan GET /api/u/[username]), dicek sebelum loader lewat
 * `guardedProfile` (dipakai metadata juga, jadi nggak bisa dilewati).
 */
export default async function PublicProfilePage({ params }: { params: Params }) {
  const { locale, username } = await params;
  setRequestLocale(locale);
  if (!USERNAME.test(username)) notFound();
  const [profile, user] = await Promise.all([guardedProfile(username), getSessionUser()]);
  if (!usable(profile)) notFound();
  const me = user ? await getOwnProfile(user.id).catch(() => null) : null;
  const viewer: ProfileViewer = me?.verified && me.username?.toLowerCase() === profile.username.toLowerCase() ? 'owner' : user ? 'member' : 'anon';
  const path = `/${locale}/u/${profile.username}`;

  return (
    <InviteShell next={path} signedIn={Boolean(user)} scene>
      <ProfileView
        profile={profile}
        frame={profile.frame}
        badgeItems={profile.badgeItems}
        viewer={viewer}
        locale={locale}
        profileUrl={new URL(path, publicEnv().NEXT_PUBLIC_SITE_URL).toString()}
      />
    </InviteShell>
  );
}
