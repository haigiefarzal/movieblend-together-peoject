import { getTranslations } from 'next-intl/server';
import { readPrivacy } from '@/app/[locale]/_lib/profile-schema';
import { regionOptions, timeZoneOptions } from '@/app/[locale]/_lib/regions';
import { BasicsForm, type BasicsInitial } from '@/components/onboarding/BasicsForm';
import { buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { AgeSection } from './AgeSection';
import { DataControls } from './DataControls';
import { PrivacyForm } from './PrivacyForm';

export interface SettingsMe extends BasicsInitial {
  username: string | null;
  verified: boolean;
  films: number;
  privacy: unknown;
  isAdult: boolean;
  /** A7: tahun lahir udah dijawab (sekali). */
  ageConfirmed: boolean;
  birthYear: number | null;
}

/** Isi halaman Pengaturan (halaman asli + fixture /styleguide/views). */
export async function SettingsView({ locale, me, email }: { locale: string; me: SettingsMe; email: string | null }) {
  const t = await getTranslations();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10">
      <h1 className="font-display text-display-md">{t('settings.title')}</h1>

      <Section title={t('settings.profileTitle')}>
        <BasicsForm initial={me} regions={regionOptions(locale)} timeZones={timeZoneOptions()} submitLabel={t('common.save')} />
      </Section>

      <Section title={t('settings.letterboxdTitle')}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted">
            {me.verified && me.username ? t('settings.letterboxdConnected', { username: me.username, count: me.films }) : t('settings.letterboxdNone')}
          </p>
          <Link href="/start" className={buttonClass('secondary')}>
            {t('settings.letterboxdManage')}
          </Link>
        </div>
      </Section>

      <Section id="age" title={t('settings.ageTitle')}>
        <AgeSection confirmed={me.ageConfirmed} birthYear={me.birthYear} />
      </Section>

      <Section title={t('settings.privacyTitle')}>
        <PrivacyForm initial={readPrivacy(me.privacy)} isAdult={me.isAdult} ageConfirmed={me.ageConfirmed} />
      </Section>

      <Section title={t('settings.dataTitle')}>
        <DataControls />
      </Section>

      <Section title={t('common.signOut')}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          {email && <p className="min-w-0 truncate text-sm text-muted">{t('settings.signOutBody', { email })}</p>}
          <form action="/auth/signout" method="post">
            <button type="submit" className={buttonClass('ghost')}>
              {t('common.signOut')}
            </button>
          </form>
        </div>
      </Section>
    </div>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-5 rounded-card border border-line bg-surface p-5 sm:p-7">
      <h2 className="font-display text-display-sm">{title}</h2>
      {children}
    </section>
  );
}
