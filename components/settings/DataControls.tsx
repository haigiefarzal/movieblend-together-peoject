'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { FormStatus } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { useRouter } from '@/i18n/navigation';

/** Unduh data saya (GET /api/me/export) + hapus akun (konfirmasi dua langkah: buka dialog, centang, pencet). */
export function DataControls() {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, startExport] = useTransition();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  function download() {
    setExportError(null);
    startExport(async () => {
      try {
        const res = await fetch('/api/me/export', { credentials: 'same-origin' });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          return setExportError(t(errorKey(body?.error ?? 'unavailable')));
        }
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement('a');
        a.href = url;
        a.download = `movieblend-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        setExportError(t('error.unavailable'));
      }
    });
  }

  function remove() {
    setDeleteError(null);
    startDelete(async () => {
      const res = await api('/api/me', { method: 'DELETE', body: { confirm: 'delete-my-account' } });
      if (!res.ok) return setDeleteError(t(errorKey(res.code)));
      router.replace('/');
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <p className="max-w-prose text-sm text-muted">{t('settings.exportBody')}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="secondary" onClick={download} disabled={exporting}>
            {exporting ? t('settings.exporting') : t('settings.export')}
          </Button>
          {exportError && <FormStatus tone="error">{exportError}</FormStatus>}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-6">
        <h3 className="text-sm font-medium">{t('settings.deleteTitle')}</h3>
        <p className="max-w-prose text-sm text-muted">{t('settings.deleteBody')}</p>
        <Button variant="danger" className="w-fit" onClick={() => setOpen(true)}>
          {t('settings.deleteOpen')}
        </Button>
      </div>

      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setSure(false);
        }}
        title={t('settings.deleteConfirmTitle')}
        description={t('settings.deleteBody')}
      >
        <div className="flex flex-col gap-5">
          <label htmlFor={`${id}-sure`} className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              id={`${id}-sure`}
              type="checkbox"
              checked={sure}
              onChange={(e) => setSure(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[color:var(--mb-red)]"
            />
            {t('settings.deleteConfirmCheck')}
          </label>
          <div className="flex flex-wrap gap-3">
            <Button variant="danger" onClick={remove} disabled={!sure || deleting}>
              {deleting ? t('settings.deleting') : t('settings.deleteConfirm')}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={deleting}>
              {t('common.cancel')}
            </Button>
          </div>
          {deleteError && <FormStatus tone="error">{deleteError}</FormStatus>}
        </div>
      </Sheet>
    </div>
  );
}
