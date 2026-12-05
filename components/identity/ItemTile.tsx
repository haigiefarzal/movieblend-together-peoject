'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { BACKDROP, PixelArt, backdropSrc } from '@/components/ui/PixelArt';
import { cx } from '@/components/ui/cx';
import type { PublicLoadout } from '@/lib/profile/public';
import { AvatarWithDecoration } from './AvatarWithDecoration';
import { PixelCoin } from './FilmPass';
import { itemKey } from './item-key';
import { isMainSlot, progressPercent, slotFor, wear, type WardrobeItem } from './wardrobe';

/**
 * Satu kotak item di grid Ruang Ganti. Preview-nya = item itu DIPAKAI karakter kamu (bukan ikon generik), jadi
 * kelihatan hasilnya sebelum dipasang.
 *
 * Semantik: cuma slot opsional (aksesori, aura, dekorasi) yang beneran toggle (klik lagi = lepas), jadi cuma di situ
 * `aria-pressed`. Slot wajib (rambut, outfit, pose, latar) nggak bisa dilepas: status "Dipakai" ikut di nama tombol,
 * bukan `aria-pressed` (yang janji bisa dibalik). Item kekunci = tombol biasa (klik = coba di panggung).
 */
export function ItemTile({
  item,
  loadout,
  signatureColor,
  worn,
  selected,
  busy,
  onPick,
  shortName,
}: {
  item: WardrobeItem;
  loadout: PublicLoadout;
  signatureColor: string | null;
  worn: boolean;
  selected: boolean;
  busy: boolean;
  onPick: (item: WardrobeItem) => void;
  /** Teks pendek di bawah kotak (mis. tanpa " – Judul Film" di grup film). Nama lengkap tetap dibacain pembaca layar. */
  shortName?: string;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const name = t(itemKey(item.slug));
  // Kostum film selama trial bisa dipakai walau belum dibeli (wearable), jadi nggak digembok.
  const locked = !item.wearable;
  const pct = progressPercent(item.progress);
  const toggle = item.wearable && !isMainSlot(slotFor(item));
  // Kostum film yang belum dibeli: harga koin di bawah nama (gratis selama trial, tetap ditandai biar jelas nanti bayar).
  const price = item.film && !item.owned && item.priceCoins !== null ? item.priceCoins : null;
  // Toggle: status dipakai dibacain lewat `aria-pressed`, nggak perlu diulang di nama.
  const state = worn && !toggle ? t('wardrobe.wearing') : locked ? t('wardrobe.locked') : null;
  const priceLabel = price !== null ? (locked ? t('wardrobe.film.tilePrice', { count: price }) : t('wardrobe.film.tileTrial')) : null;

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => onPick(item)}
        aria-pressed={toggle ? worn : undefined}
        aria-busy={busy || undefined}
        data-selected={selected || undefined}
        className={cx(
          'group flex w-full flex-col gap-1.5 rounded-card p-1.5 text-left outline-none transition-colors duration-150',
          'focus-visible:ring-2 focus-visible:ring-text',
          selected ? 'bg-surface-2' : 'hover:bg-surface',
        )}
      >
        <span
          className={cx(
            'relative block aspect-square overflow-hidden rounded-control border bg-[#1a2027]',
            worn ? 'border-transparent' : selected ? 'border-line-strong' : 'border-line',
          )}
        >
          <TilePreview item={item} loadout={loadout} signatureColor={signatureColor} />
          {locked && <span aria-hidden className="absolute inset-0 bg-bg/45" />}
          {worn && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-control ring-2 ring-inset ring-accent-a" />}
          {worn && (
            <span aria-hidden className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-text text-bg">
              <PixelCheck />
            </span>
          )}
          {locked && (
            <span aria-hidden className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full border border-line-strong bg-bg/85 text-text">
              <PixelLock />
            </span>
          )}
          {item.premium && (
            <span aria-hidden className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full border border-line-strong bg-bg/85 text-ivory">
              <PixelStar />
            </span>
          )}
          {busy && <span aria-hidden className="mb-rv-spin mb-rv-anim absolute bottom-1.5 right-1.5 size-3 rounded-full border-2 border-text border-r-transparent" />}
          {locked && item.progress && (
            <span aria-hidden className="absolute inset-x-1.5 bottom-1.5 h-1.5 overflow-hidden rounded-full bg-bg/80">
              <span className="block h-full bg-text" style={{ width: `${pct}%` }} />
            </span>
          )}
        </span>
        {/* Nama tombol dari isi (bukan aria-label): harga koin itu teks kelihatan, jadi aria-label yang beda urutan bikin nama
            yang dibacain nggak cocok sama yang dilihat (WCAG 2.5.3). Versi kelihatan disembunyiin dari pembaca layar. */}
        <span className="sr-only">{[name, state, item.premium ? t('wardrobe.source.premium') : null, priceLabel].filter(Boolean).join(', ')}</span>
        <span aria-hidden className={cx('truncate px-0.5 text-xs leading-tight', locked ? 'text-subtle' : 'text-muted group-data-[selected]:text-text')}>{shortName ?? name}</span>
        {/* Harga di bawah nama, bukan di atas gambar: chip di pojok dulu nutupin aksesori tangan (palu, sabun, kapak). */}
        {price !== null && (
          <span aria-hidden className="-mt-1 flex items-center gap-1 px-0.5 font-mono text-[11px] tabular-nums text-muted">
            <PixelCoin className="size-3" />
            {format.number(price)}
          </span>
        )}
      </button>
    </li>
  );
}

/** Kotak "kosong" buat slot opsional (aura, dekorasi): lepas item. Bukan toggle (klik lagi nggak masang apa-apa), jadi status cukup di nama. */
export function NoneTile({ label, worn, busy, onPick, children }: { label: string; worn: boolean; busy: boolean; onPick: () => void; children: React.ReactNode }) {
  const t = useTranslations();
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onPick}
        aria-busy={busy || undefined}
        className="group flex w-full flex-col gap-1.5 rounded-card p-1.5 text-left outline-none transition-colors duration-150 hover:bg-surface focus-visible:ring-2 focus-visible:ring-text"
      >
        <span className={cx('relative block aspect-square overflow-hidden rounded-control border bg-[#1a2027]', worn ? 'border-transparent' : 'border-dashed border-line-strong')}>
          {children}
          {worn && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-control ring-2 ring-inset ring-accent-a" />}
        </span>
        <span className="truncate px-0.5 text-xs leading-tight text-muted">
          {label}
          {worn && <span className="sr-only">, {t('wardrobe.wearing')}</span>}
        </span>
      </button>
    </li>
  );
}

function TilePreview({ item, loadout, signatureColor }: { item: WardrobeItem; loadout: PublicLoadout; signatureColor: string | null }) {
  if (item.kind === 'backdrop') {
    return <PixelArt src={backdropSrc(item.slug)} width={BACKDROP.width} height={BACKDROP.height} alt="" className="absolute inset-0 size-full object-cover" />;
  }
  if (item.kind === 'decoration') {
    return (
      <span className="absolute inset-[8%] block">
        <AvatarWithDecoration pfpUrl={loadout.pfp?.url ?? null} look={loadout} signatureColor={signatureColor} frame={item.frame} still className="size-full" />
      </span>
    );
  }
  const look = wear(loadout, item);
  const headshot = item.kind === 'hair' || (item.kind === 'accessory' && (item.socket === 'head' || item.socket === 'face'));
  return (
    <PixelAvatar
      hair={look.hair}
      outfit={look.outfit}
      pose={look.pose}
      equipped={look.equipped}
      skinTone={look.skinTone}
      signatureColor={signatureColor}
      headshot={headshot}
      still
      className={headshot ? 'absolute inset-[6%] size-[88%]' : 'absolute inset-x-0 bottom-0 mx-auto h-[92%] w-auto'}
    />
  );
}

export function PixelCheck({ className = 'size-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 8 8" className={className} shapeRendering="crispEdges" aria-hidden>
      <path d="M6 1h1v1h1v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4h1v1h1v1h1V5h1V4h1V3h1V2H6z" fill="currentColor" />
    </svg>
  );
}

/** Bintang pixel 7 × 7: tanda item premium (dipakai juga di kartu info). */
export function PixelStar({ className = 'size-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 7 7" className={className} shapeRendering="crispEdges" aria-hidden>
      <path d="M3 0h1v2h3v1H6v1H5v1h1v2H5V6H4V5H3v1H2v1H1V5h1V4H1V3H0V2h3z" fill="currentColor" />
    </svg>
  );
}

export function PixelLock({ className = 'size-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 8 8" className={className} shapeRendering="crispEdges" aria-hidden>
      <path d="M2 1h1V0h2v1h1v2h1v5H1V3h1zm1 2h2V1H3zm0 2v1h2V5z" fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
