'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/app/[locale]/_lib/api';
import { AgeForm } from '@/components/lobby/AgeForm';

/**
 * Tahun lahir di Pengaturan (A7: `POST /api/me/age`, sekali per akun, nggak di belakang LOBBY_ENABLED). Nentuin aturan
 * di bawah 18 (Rak Film privat, chat mati, Lobi cuma emote + Ajak Blend). Udah diisi = cuma ditampilin, nggak bisa diubah.
 */
export function AgeSection({ confirmed, birthYear }: { confirmed: boolean; birthYear: number | null }) {
  const t = useTranslations('settings');
  const router = useRouter();
  const [closed, setClosed] = useState(false);

  if (confirmed || closed) {
    return <p className="text-sm leading-relaxed text-muted">{birthYear !== null && !closed ? t('ageSet', { year: birthYear }) : t('ageClosed')}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted">{t('ageBody')}</p>
      <AgeForm
        idPrefix="settings-age"
        submit={(birthYear) => api<{ isAdult: boolean }>('/api/me/age', { body: { birthYear } })}
        onDone={(res) => {
          if ('closed' in res) setClosed(true);
          router.refresh();
        }}
      />
    </div>
  );
}
