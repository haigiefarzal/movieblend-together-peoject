'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { cx } from '@/components/ui/cx';
import { PixelCoin } from './FilmPass';
import { priceAmount, suggestedPack, type CoinPack } from './wardrobe';

/**
 * Sheet top-up koin. Daftar paket dari tabel `products` (harga cuma tampilan; yang ditagih harga di Polar).
 * Bayar mati / belum ada paket aktif = "segera hadir". Belum 18+ yang dikonfirmasi = kalimat 18+ (keputusan owner 5 Des). `missing` = kekurangan koin buat item yang lagi dilihat
 * (paket terkecil yang nutup disorot).
 */
export function CoinTopUp({
  open,
  onClose,
  packs,
  billingEnabled,
  canPay = true,
  coins,
  missing,
  busySku,
  onBuy,
}: {
  open: boolean;
  onClose: () => void;
  packs: readonly CoinPack[];
  billingEnabled: boolean;
  /** 18+ yang udah dikonfirmasi. Selain itu daftar paket nggak ditampilin (server tetap nolak `adults_only`). */
  canPay?: boolean;
  coins: number;
  missing: number;
  busySku: string | null;
  onBuy: (pack: CoinPack) => void;
}) {
  const t = useTranslations('wardrobe.coins');
  const format = useFormatter();
  const packsOpen = billingEnabled && packs.length > 0;
  const available = packsOpen && canPay;
  const pick = missing > 0 ? suggestedPack(packs, missing) : null;

  return (
    <Sheet open={open} onClose={onClose} title={t('title')} description={available ? t('lede') : packsOpen ? t('adultsOnly') : t('comingSoon')}>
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
        ) : null}
        <p className="text-xs text-subtle">{t('fineprint')}</p>
      </div>
    </Sheet>
  );
}
