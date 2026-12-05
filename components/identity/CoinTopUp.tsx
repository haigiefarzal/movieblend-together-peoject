'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Link } from '@/i18n/navigation';
import { PixelCoin } from './FilmPass';
import { priceAmount, suggestedPack, type CoinPack } from './wardrobe';

/**
 * Sheet top-up koin. Daftar paket dari tabel `products` (harga cuma tampilan; yang ditagih harga di Polar).
 * Bayar mati / belum ada paket aktif = "segera hadir". Top up cuma 18+ (cek server: `purchaseAgeError`, lib/billing/age.ts):
 * - `age_required` (tahun lahir belum diisi) = ajakan konfirmasi di Pengaturan, TANPA nyebut 18 (kalimat umur netral,
 *   biar orang nggak ngarang tahun lahir).
 * - `adults_only` (udah dikonfirmasi, di bawah 18) = kalimat 18+.
 * `missing` = kekurangan koin buat item yang lagi dilihat (paket terkecil yang nutup disorot).
 */
/** Kenapa belum boleh top up: kode error checkout yang sama (`purchaseAgeError`). */
export type PayBlock = 'age_required' | 'adults_only' | null;

export function CoinTopUp({
  open,
  onClose,
  packs,
  billingEnabled,
  payBlock = null,
  coins,
  missing,
  busySku,
  onBuy,
}: {
  open: boolean;
  onClose: () => void;
  packs: readonly CoinPack[];
  billingEnabled: boolean;
  /** Alasan belum boleh bayar (sama dengan error checkout). null = boleh. Daftar paket cuma tampil kalau null. */
  payBlock?: PayBlock;
  coins: number;
  missing: number;
  busySku: string | null;
  onBuy: (pack: CoinPack) => void;
}) {
  const t = useTranslations('wardrobe.coins');
  const format = useFormatter();
  const packsOpen = billingEnabled && packs.length > 0;
  const available = packsOpen && payBlock === null;
  const pick = missing > 0 ? suggestedPack(packs, missing) : null;

  return (
    <Sheet open={open} onClose={onClose} title={t('title')} description={available ? t('lede') : !packsOpen ? t('comingSoon') : payBlock === 'age_required' ? t('ageRequired') : t('adultsOnly')}>
      <div className="flex flex-col gap-4">
        <p className="flex items-center gap-2 text-sm text-muted">
          <PixelCoin className="size-4" />
          {t('balance', { count: coins })}
          {missing > 0 && <span className="text-text">{t('missing', { count: missing })}</span>}
        </p>
        {available ? (
          <ul className="flex flex-col gap-2">
            {packs.map((p) => {
              const amount = priceAmount(p.priceCents, p.currency);
              const price = amount !== null && amount > 0 && p.currency ? format.number(amount, { style: 'currency', currency: p.currency }) : null;
              const highlight = pick?.sku === p.sku;
              return (
                <li key={p.sku}>
                  <div className={cx('flex items-center gap-3 rounded-card border p-3', highlight ? 'border-accent-a bg-surface-2' : 'border-line')}>
                    <PixelCoin className="size-6 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-lg tabular-nums text-ivory">{format.number(p.coins)}</p>
                      <p className="text-xs text-muted">{highlight ? t('enough') : t('packHint')}</p>
                    </div>
                    <Button variant={highlight ? 'blend' : 'secondary'} disabled={busySku !== null} onClick={() => onBuy(p)}>
                      {busySku === p.sku ? t('opening') : price ? t('buyFor', { price }) : t('buy')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : packsOpen && payBlock === 'age_required' ? (
          <Link href="/settings#age" className={cx(buttonClass('secondary'), 'self-start')}>
            {t('confirmAge')}
          </Link>
        ) : null}
        <p className="text-xs text-subtle">{t('fineprint')}</p>
      </div>
    </Sheet>
  );
}
