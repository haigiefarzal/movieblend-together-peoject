'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useRouter } from '@/i18n/navigation';

/**
 * Hapus blend (DELETE /api/blends/<id>): skor, cerita, rak, dan kartu publiknya hilang buat DUA anggota. Konfirmasi
 * di sheet, bukan `confirm()`, biar jelas apa yang hilang. Berhasil → balik ke beranda.
 */
export function DeleteBlend({ blendId, partnerName, fixture = false }: { blendId: string; partnerName: string; fixture?: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div className="flex flex-col gap-3 rounded-card border border-line p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-base font-medium">{t('deleteBlend.title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('deleteBlend.body', { name: partnerName })}</p>
        </div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t('deleteBlend.open')}
        </Button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('deleteBlend.confirmTitle')} description={t('deleteBlend.confirmBody', { name: partnerName })}>
        <div className="flex flex-col gap-3 px-5 pt-5">
          {error && (
            <p role="alert" className="text-sm text-muted">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={pending || fixture}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const res = await api(`/api/blends/${encodeURIComponent(blendId)}`, { method: 'DELETE' });
                  if (!res.ok) return setError(t(errorKey(res.code)));
                  router.replace('/home');
                })
              }
            >
              {pending ? t('deleteBlend.deleting') : t('deleteBlend.confirm')}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
