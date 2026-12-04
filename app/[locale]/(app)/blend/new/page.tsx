import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { InviteCreator } from '@/components/blend/InviteCreator';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';
import { getOwnProfile, requireUser } from '../../../_lib/session';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'blendNew' });
  return { title: t('metaTitle'), robots: { index: false } };
}

/**
 * Ajak Blend (Orang B tiruan/haigie). Dikunci kalau belum ada film: yang diundang bakal kena `inviter_needs_letterboxd`
 * kalau pengundangnya kosong, jadi mendingan dicegah dari sini.
 */
export default async function NewBlendPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  // Dari tombol "Blend with me" di profil publik: cuma buat judul (undangan tetap link yang dikirim sendiri).
  const withName = typeof sp.with === 'string' && /^[A-Za-z0-9_]{1,30}$/.test(sp.with) ? sp.with : null;
  const path = withName ? `/${locale}/blend/new?with=${withName}` : `/${locale}/blend/new`;
  const user = await requireUser(locale, path);
  const [me, t] = await Promise.all([getOwnProfile(user.id), getTranslations()]);
  const ready = (me?.films ?? 0) > 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <header>
        <h1 className="font-display text-display-md text-balance">{withName ? t('blendNew.withTitle', { name: `@${withName}` }) : t('blendNew.title')}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{withName ? t('blendNew.withLede', { name: `@${withName}` }) : t('blendNew.lede')}</p>
      </header>
      {ready ? (
        <InviteCreator turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined} />
      ) : (
        <section className="flex flex-col gap-4 rounded-card border border-line-strong bg-surface p-5 sm:flex-row sm:items-center">
          <MotifSprite motif="magnifier" className="w-14 shrink-0" />
          <div className="flex-1">
            <h2 className="text-base font-medium">{t('blendNew.lockedTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('blendNew.lockedBody')}</p>
          </div>
          <Link href={`/start?next=${encodeURIComponent(path)}`} className={buttonClass('primary')}>
            <ButtonLabel chevron>{t('blendNew.lockedCta')}</ButtonLabel>
          </Link>
        </section>
      )}
    </div>
  );
}
