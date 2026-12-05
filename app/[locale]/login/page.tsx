import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { Logo } from '@/components/ui/Logo';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { SceneBackdrop } from '@/components/ui/SceneBackdrop';
import { Link } from '@/i18n/navigation';
import { appNextPath } from '@/lib/next-path';
import { LoginForm, type LoginNotice } from './login-form';

const NOTICES = new Set<LoginNotice>(['link', 'limited', 'oauth']);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'auth' });
  return { title: t('title'), robots: { index: false } };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string | string[]; next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('auth');
  const sp = await searchParams;
  const notice = typeof sp.error === 'string' && NOTICES.has(sp.error as LoginNotice) ? (sp.error as LoginNotice) : undefined;
  const next = appNextPath(typeof sp.next === 'string' ? sp.next : null, locale);

  return (
    <main className="flex min-h-dvh flex-col">
      {/* Latar adegan cuma di area isi (footer punya gambar sendiri). */}
      <div className="relative isolate flex flex-1 flex-col">
        <SceneBackdrop fill />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-5 py-12">
          {/* Di atas adegan: logo di kotak arang bersudut bulat (docs/brand.md), bukan kotak tajam latar gambarnya. */}
          <Link href="/" className="self-center rounded-card bg-bg p-2.5">
            <Logo variant="mark" width={64} />
          </Link>
          <div className="flex items-center justify-center gap-3">
            <MotifSprite motif="popcorn" className="w-9" />
            <h1 className="font-display text-display-sm text-balance">{t('title')}</h1>
          </div>
          <LoginForm
            locale={locale}
            next={next}
            google={process.env.AUTH_GOOGLE_ENABLED === 'true'}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
            notice={notice}
          />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
