'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';

/** Error boundary per halaman: pesan jelas + coba lagi. Detailnya udah dicatat server (onRequestError). */
export default function LocaleError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations();
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-5 px-5 text-center">
      <MotifSprite motif="rain" className="w-16" />
      <h1 className="font-display text-display-sm">{t('common.error')}</h1>
      <p className="text-sm text-muted">{t('error.unavailable')}</p>
      <Button variant="secondary" onClick={reset}>
        {t('common.retry')}
      </Button>
    </main>
  );
}
