'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { useRouter } from '@/i18n/navigation';
import { CHECKOUT_POLL_MS, checkoutLanded, clearCheckoutSku, pendingCheckoutCoins, pendingCheckoutSku, type Entitlement } from './wardrobe';

/**
 * Balik dari checkout Polar (`/wardrobe?checkout_id=...`, B6). Parameter URL CUMA pemicu buat nanya server
 * (GET /api/billing/status); status bayar nggak pernah diambil dari URL. Kalau entitlement buat SKU yang dibeli udah
 * masuk → refresh data Ruang Ganti. Paket koin: selesai kalau saldo dari server naik dari saldo sebelum checkout (paket
 * boleh dibeli berkali-kali). Kalau belum (webhook telat) → bilang lagi diproses + tombol cek lagi.
 *
 * Pemanggil (WardrobeView) nyimpen "lagi balik dari checkout" di state lokal, jadi pas `?checkout_id` dibuang dari URL
 * di bawah, banner ini tetap kepasang sampai ditutup (`onDismiss`).
 */
export function CheckoutReturn({ fixture, onDismiss }: { fixture?: 'checking' | 'done' | 'slow'; onDismiss?: () => void }) {
  const t = useTranslations('wardrobe.checkout');
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'done' | 'slow' | 'hidden'>(fixture ?? 'checking');
  const [run, setRun] = useState(0);
  // Paket koin? Dibaca sekali (sessionStorage dihapus pas selesai, tapi teksnya tetap "koin masuk").
  const [coinPack] = useState(() => !fixture && pendingCheckoutCoins() !== null);

  useEffect(() => {
    if (fixture) return;
    let cancelled = false;
    let timer: number | undefined;
    let attempt = 0;
    // SKU yang dibeli di tab ini (disimpan sebelum pindah ke Polar). Nggak ada = cadangan: entitlement baru apa pun.
    const sku = pendingCheckoutSku();
    const coinsBefore = pendingCheckoutCoins();
    const check = async () => {
      const res = await api<{ entitlements: Entitlement[]; coins?: number }>('/api/billing/status');
      if (cancelled) return;
      if (res.ok && checkoutLanded(res.data, sku, coinsBefore)) {
        clearCheckoutSku();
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
  const dismiss = () => {
    setState('hidden');
    onDismiss?.();
  };
  return (
    <div
      role="status"
      className="mb-grain-local relative flex flex-col gap-3 overflow-hidden rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center"
    >
      <span aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
      {state === 'checking' && <span aria-hidden className="mb-rv-spin mb-rv-anim size-4 shrink-0 rounded-full border-2 border-text border-r-transparent" />}
      <p className="flex-1 text-sm">{coinPack && state !== 'checking' ? t(state === 'done' ? 'coinsDone' : 'coinsSlow') : t(state)}</p>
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
        <Button variant="ghost" onClick={dismiss}>
          {t('dismiss')}
        </Button>
      )}
    </div>
  );
}
