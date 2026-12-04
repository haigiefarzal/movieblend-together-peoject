import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SettingsView } from '@/components/settings/SettingsView';
import { getOwnProfile, requireUser } from '../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'settings' });
  return { title: t('metaTitle'), robots: { index: false } };
}

/** Pengaturan (Orang B tiruan/haigie): profil, Letterboxd, privasi, data (ekspor/hapus), keluar. */
export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/settings`);
  const me = await getOwnProfile(user.id);
  return (
    <SettingsView
      locale={locale}
      email={user.email ?? null}
      me={{
        region: me?.region ?? null,
        timeZone: me?.timeZone ?? null,
        signatureColor: me?.signatureColor ?? null,
        locale: me?.locale ?? null,
        username: me?.username ?? null,
        verified: me?.verified ?? false,
        films: me?.films ?? 0,
        privacy: me?.privacy ?? null,
        isAdult: me?.isAdult ?? false,
        ageConfirmed: me?.ageConfirmed ?? false,
        birthYear: me?.birthYear ?? null,
      }}
    />
  );
}
