import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Onboarding } from '@/components/onboarding/Onboarding';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import { appNextPath } from '@/lib/next-path';
import { regionOptions, timeZoneOptions } from '../../_lib/regions';
import { getOwnProfile, requireUser } from '../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'start' });
  return { title: t('metaTitle'), robots: { index: false } };
}

/** Onboarding (Orang B tiruan/haigie): profil dasar → Letterboxd (MB-XXXX) → ZIP opsional. `?next=` balik ke undangan. */
export default async function StartPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const raw = (await searchParams).next;
  const next = typeof raw === 'string' && raw ? appNextPath(raw, locale) : null;
  const self = `/${locale}/start${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  const user = await requireUser(locale, self);
  const me = await getOwnProfile(user.id);

  return (
    <Onboarding
      me={{
        region: me?.region ?? null,
        timeZone: me?.timeZone ?? null,
        signatureColor: me?.signatureColor ?? null,
        locale: me?.locale ?? null,
        username: me?.username ?? null,
        verified: me?.verified ?? false,
        films: me?.films ?? 0,
        zip: me?.zip ?? { films: 0, importedAt: null },
        claim: me?.claim ?? null,
        loadout: me?.loadout ?? DEFAULT_LOADOUT,
      }}
      regions={regionOptions(locale)}
      timeZones={timeZoneOptions()}
      next={next}
      email={user.email ?? null}
      self={self}
    />
  );
}
