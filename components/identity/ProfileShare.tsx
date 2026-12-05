'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';

/**
 * Tombol "Bagikan profil" buat pemilik (B5). HP: share sheet bawaan (`navigator.share`). Kalau nggak ada / dibatalin:
 * salin link. Profil yang dibagi = pintu masuk undangan (docs/PLAN.md › Identitas).
 */
export function ProfileShare({ url, title, text }: { url: string; title: string; text: string }) {
  const t = useTranslations('profile');
  // Dicek pas klik (bukan pas render) biar markup server = client.
  const [fallback, setFallback] = useState(false);
  if (fallback) return <CopyButton value={url} label={t('copyLink')} variant="primary" />;
  return (
    <Button
      variant="primary"
      onClick={async () => {
        if (typeof navigator.share !== 'function') {
          setFallback(true);
          return;
        }
        try {
          await navigator.share({ url, title, text });
        } catch (e) {
          if ((e as Error).name !== 'AbortError') setFallback(true);
        }
      }}
    >
      {t('share')}
    </Button>
  );
}
