'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { useRouter } from '@/i18n/navigation';
import { CHECKOUT_POLL_MS, hasFreshEntitlement, type Entitlement } from './wardrobe';


/**
 * Balik dari checkout Polar (`/wardrobe?checkout_id=...`, B6). Parameter URL CUMA pemicu buat nanya server
 * (GET /api/billing/status); status bayar nggak pernah diambil dari URL. Kalau entitlement udah masuk → refresh data
 * Ruang Ganti. Kalau belum (webhook telat) → bilang lagi diproses + tombol cek lagi.
 */
export function CheckoutReturn({ fixture }: { fixture?: 'checking' | 'done' | 'slow' }) {
  const t = useTranslations('wardrobe.checkout');
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'done' | 'slow' | 'hidden'>(fixture ?? 'checking');
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (fixture) return;
    let cancelled = false;
    let timer: number | undefined;
    let attempt = 0;
    const check = async () => {
      const res = await api<{ entitlements: Entitlement[] }>('/api/billing/status');
      if (cancelled) return;
      if (res.ok && hasFreshEntitlement(res.data.entitlements)) {
        setState('done');
        // Buang ?checkout_id dari alamat + ambil ulang data server (item baru kebuka).
        router.replace('/wardrobe', { scroll: false });
        router.refresh();
        return;
      }
      attempt += 1;
      const delay = CHECKOUT_POLL_MS[attempt];
      if (delay === undefined) {
        setState('slow');
        return;
      }
      timer = window.setTimeout(check, delay);
    };
    timer = window.setTimeout(check, CHECKOUT_POLL_MS[0]);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fixture, router, run]);

  if (state === 'hidden') return null;
  return (
    <div
      role="status"
      className="mb-grain-local relative flex flex-col gap-3 overflow-hidden rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center"
    >
      <span aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
      {state === 'checking' && <span aria-hidden className="mb-rv-spin mb-rv-anim size-4 shrink-0 rounded-full border-2 border-text border-r-transparent" />}
      <p className="flex-1 text-sm">{t(state)}</p>
      {state === 'slow' && (
        <Button
          variant="secondary"
          onClick={() => {
            setState('checking');
            setRun((r) => r + 1);
          }}
        >
          {t('again')}
        </Button>
      )}
      {state === 'done' && (
        <Button variant="ghost" onClick={() => setState('hidden')}>
          {t('dismiss')}
        </Button>
      )}
    </div>
  );
}
