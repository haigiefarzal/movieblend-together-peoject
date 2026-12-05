import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { Link } from '@/i18n/navigation';

// Placeholder dari Orang A (hari 1) biar deploy pertama ada isinya. Landing asli = Orang B.
export default function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations('home');

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4">
      <h1 className="text-3xl font-semibold">MovieBlend</h1>
      <p className="text-wordmark">{t('tagline')}</p>
      <Link href="/login" className="underline underline-offset-4">
        {t('signIn')}
      </Link>
    </main>
  );
}
