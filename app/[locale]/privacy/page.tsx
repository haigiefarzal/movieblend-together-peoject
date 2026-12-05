import type { Metadata } from 'next';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { ProsePage, ProseSection, proseLink } from '@/components/nav/ProsePage';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { pageAlternates } from '@/lib/seo/site';

/** Email proyek (boleh publik, udah dipakai di consent screen Google). Owner bisa ganti pas ada domain. */
const CONTACT = 'movieblendproject@gmail.com';
/** Tanggal isi halaman ini terakhir disamain dengan docs/privacy.md. */
const UPDATED = '2026-12-04';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'privacyPage' });
  return { title: t('metaTitle'), alternates: pageAlternates(locale, '/privacy') };
}

/** Privasi: ringkasan docs/privacy.md dalam bahasa sehari-hari. Statis; tombol ekspor/hapus ada di /settings. */
export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format] = await Promise.all([getTranslations('privacyPage'), getFormatter()]);
  const keep = ['keepAccount', 'keepProfile', 'keepFilms', 'keepBlends', 'keepPhoto', 'keepLogs', 'keepDevice'] as const;

  return (
    <ProsePage title={t('title')} lede={t('lede')}>
      <ProseSection title={t('principlesTitle')}>
        <ul className="flex flex-col gap-3">
          {(['p1', 'p2', 'p3', 'p4'] as const).map((k, i) => (
            <li key={k} className="flex gap-3">
              <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-[1px] ${i % 2 ? 'bg-accent-b' : 'bg-accent-a'}`} />
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>
      </ProseSection>
      <ProseSection title={t('keepTitle')}>
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface">
          {keep.map((k) => (
            <li key={k} className="px-5 py-4 text-sm leading-relaxed">
              {t(k)}
            </li>
          ))}
        </ul>
      </ProseSection>
      <ProseSection title={t('whereTitle')}>
        <p>{t('where')}</p>
      </ProseSection>
      <ProseSection title={t('partnersTitle')}>
        <p>{t('partners')}</p>
      </ProseSection>
      <ProseSection title={t('rightsTitle')}>
        <p>{t('rights')}</p>
        <Link href="/settings" className={buttonClass('secondary', 'w-fit')}>
          <ButtonLabel chevron>{t('toSettings')}</ButtonLabel>
        </Link>
      </ProseSection>
      <ProseSection title={t('contactTitle')}>
        <p>
          {t.rich('contact', {
            email: CONTACT,
            a: (c) => (
              <a href={`mailto:${CONTACT}`} className={proseLink}>
                {c}
              </a>
            ),
          })}
        </p>
        <p className="font-mono text-xs text-subtle">
          {t('updated', { date: format.dateTime(new Date(`${UPDATED}T00:00:00Z`), { dateStyle: 'long', timeZone: 'UTC' }) })}
        </p>
      </ProseSection>
    </ProsePage>
  );
}
