'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { useRouter } from '@/i18n/navigation';
import { api, errorKey } from '@/app/[locale]/_lib/api';

/** Batalin undangan pending (DELETE /api/blends/<id>). Link lama langsung mati. */
export function CancelInviteButton({ id }: { id: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        className="h-11 px-3"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t('dashboard.cancelConfirm'))) return;
          start(async () => {
            const res = await api(`/api/blends/${id}`, { method: 'DELETE' });
            if (!res.ok) return setError(t(errorKey(res.code)));
            router.refresh();
          });
        }}
      >
        {t('dashboard.cancel')}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-muted">
          {error}
        </p>
      )}
    </div>
  );
}
