'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { cx } from '@/components/ui/cx';
import { genreLabel } from '@/components/blend/text';
import { itemKey } from './item-key';
import { PixelCheck, PixelLock } from './ItemTile';
import { isMainSlot, priceAmount, progressPercent, slotFor, unlockSpec, type Rarity, type WardrobeItem } from './wardrobe';

/** Warna permata kelangkaan: turunan terang dari warna logo (kontras ≥ 4.5:1 di atas arang). */
const GEM: Record<Rarity, string> = { common: '#B7BBC2', rare: '#5FC0CF', epic: '#D98AC4' };

/**
 * Kartu detail item yang dipilih (B5): nama, kelangkaan, asal, tanggal didapet, syarat + progres buat yang kekunci,
 * dan tombol Pakai / Lepas / Beli. Yang nentuin boleh dipasang tetap server.
 */
export function ItemInfo({
  item,
  worn,
  busy,
  billingEnabled,
  buying,
  onWear,
  onTakeOff,
  onBuy,
  className,
}: {
  item: WardrobeItem;
  worn: boolean;
  busy: boolean;
  billingEnabled: boolean;
  buying: boolean;
  onWear: (item: WardrobeItem) => void;
  onTakeOff: (item: WardrobeItem) => void;
  onBuy: (item: WardrobeItem) => void;
  className?: string;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const name = t(itemKey(item.slug));
  const spec = unlockSpec(item);
  const slot = slotFor(item);
  const pct = progressPercent(item.progress);

  const howToGet = (() => {
    if (!spec) return null;
    switch (spec.key) {
      case 'genre':
        return t('wardrobe.unlock.genre', { count: spec.count, genre: genreLabel(t, spec.genre) });
      case 'duo':
        return t('wardrobe.unlock.duo');
      case 'premium':
        return t('wardrobe.unlock.premium');
      default:
        return t(`wardrobe.unlock.${spec.key}`, { count: spec.count });
    }
  })();

  const since = item.owned && item.source !== 'starter' && item.acquiredAt ? format.dateTime(new Date(item.acquiredAt), { dateStyle: 'medium' }) : null;
  const amount = item.product ? priceAmount(item.product.priceCents, item.product.currency) : null;
  const price = amount !== null && amount > 0 && item.product?.currency ? format.number(amount, { style: 'currency', currency: item.product.currency }) : null;
  const canBuy = !item.owned && item.premium && billingEnabled && Boolean(item.product);

  return (
    <section aria-labelledby="item-info-name" className={cx('rounded-card border border-line bg-surface p-4 sm:p-5', className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <h3 id="item-info-name" className="text-2xl font-semibold leading-tight tracking-tight text-ivory">
            {name}
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Chip icon={<Gem color={GEM[item.rarity]} />}>{t(`wardrobe.rarity.${item.rarity}`)}</Chip>
            <Chip>{t(`wardrobe.source.${item.source}`)}</Chip>
            {item.socket && <Chip>{t(`wardrobe.socket.${item.socket}`)}</Chip>}
          </div>

          {item.owned ? (
            <p className="mt-3 text-sm text-muted">{since ? t('wardrobe.since', { date: since }) : t('wardrobe.starterNote')}</p>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5">
              {howToGet && (
                <p className="flex items-start gap-2 text-sm text-text">
                  <PixelLock className="mt-1 size-3 shrink-0 text-muted" />
                  <span>{howToGet}</span>
                </p>
              )}
              {item.progress && (
                <div>
                  <div
                    role="progressbar"
                    aria-label={t('wardrobe.progressLabel', { name })}
                    aria-valuemin={0}
                    aria-valuemax={item.progress.target}
                    aria-valuenow={Math.min(item.progress.current, item.progress.target)}
                    aria-valuetext={t('wardrobe.progress', { current: format.number(item.progress.current), target: format.number(item.progress.target) })}
                    className="h-2 overflow-hidden rounded-full bg-surface-2"
                  >
                    <div className="h-full rounded-full bg-accent-a" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1.5 flex justify-between gap-3 font-mono text-xs text-muted tabular-nums">
                    <span>{t('wardrobe.progress', { current: format.number(item.progress.current), target: format.number(item.progress.target) })}</span>
                    <span>{t('wardrobe.remaining', { count: item.progress.remaining })}</span>
                  </p>
                </div>
              )}
              {item.source === 'taste' && <p className="text-xs text-subtle">{t('wardrobe.tasteHint')}</p>}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
          {item.owned ? (
            worn ? (
              isMainSlot(slot) ? (
                <p className="flex h-11 items-center gap-2 text-sm text-muted">
                  <span className="grid size-5 place-items-center rounded-full bg-accent-a text-bg">
                    <PixelCheck className="size-2.5" />
                  </span>
                  {t('wardrobe.wearing')}
                </p>
              ) : (
                <Button variant="secondary" disabled={busy} onClick={() => onTakeOff(item)}>
                  {t('wardrobe.takeOff')}
                </Button>
              )
            ) : (
              <Button variant="primary" disabled={busy} onClick={() => onWear(item)}>
                {t('wardrobe.wear')}
              </Button>
            )
          ) : canBuy ? (
            <Button variant="blend" disabled={buying} onClick={() => onBuy(item)}>
              {buying ? t('wardrobe.buying') : price ? t('wardrobe.buyFor', { price }) : t('wardrobe.buy')}
            </Button>
          ) : item.premium ? (
            <p className="flex h-11 items-center text-sm text-muted">{t('wardrobe.notOnSale')}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Gem({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 6 6" className="size-2.5" shapeRendering="crispEdges" aria-hidden>
      <path d="M1 0h4v1h1v2H5v1H4v1H3v1H3V5H2V4H1V3H0V1h1z" fill={color} />
      <path d="M1 1h2v1H1z" fill="#F0EFED" opacity="0.7" />
    </svg>
  );
}
