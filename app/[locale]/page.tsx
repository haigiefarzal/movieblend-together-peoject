import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { buttonClass } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Link } from '@/i18n/navigation';

// Halaman depan sementara (B1). Landing asli nyusul di tugas "Landing page + i18n".
export default function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations('home');

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-6 text-center">
      <Logo width={220} priority />
      <p className="font-display text-display-md text-balance">{t('tagline')}</p>
      <Link href="/login" className={buttonClass('primary', 'w-full max-w-xs')}>
        {t('signIn')}
      </Link>
    </main>
  );
}
