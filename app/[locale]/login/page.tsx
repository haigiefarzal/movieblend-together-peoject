import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Logo } from '@/components/ui/Logo';
import { Link } from '@/i18n/navigation';
import { LoginForm, type LoginNotice } from './login-form';

const NOTICES = new Set<LoginNotice>(['link', 'limited', 'oauth']);

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('auth');
  const error = (await searchParams).error;
  const notice = typeof error === 'string' && NOTICES.has(error as LoginNotice) ? (error as LoginNotice) : undefined;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <Link href="/" className="self-center rounded-card">
        <Logo variant="mark" width={72} />
      </Link>
      <h1 className="text-center font-display text-display-md text-balance">{t('title')}</h1>
      <LoginForm
        locale={locale}
        google={process.env.AUTH_GOOGLE_ENABLED === 'true'}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
        notice={notice}
      />
    </main>
  );
}
