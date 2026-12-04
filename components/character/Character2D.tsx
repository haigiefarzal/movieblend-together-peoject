'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import type { RiveCharacterProps } from './RiveCharacter';
import { useReducedMotion } from './useReducedMotion';

// Runtime Rive (WASM + canvas) cuma jalan di browser, dan chunk-nya baru diunduh pas karakter dipakai.
const RiveCharacter = dynamic(() => import('./RiveCharacter'), { ssr: false, loading: () => null });

export interface Character2DProps extends Omit<RiveCharacterProps, 'still' | 'className'> {
  /** Gambar cadangan (PNG/WebP pose) kalau file .riv gagal dimuat. */
  fallbackImage?: string;
  /** Cadangan berupa elemen (mis. avatar pixel) kalau file .riv gagal dimuat. Menang atas `fallbackImage`. */
  fallback?: ReactNode;
  /** Paksa diam/gerak (lab, snapshot). Default: ikut prefers-reduced-motion. */
  still?: boolean;
  className?: string;
}

/**
 * Karakter 2D "Kru MovieBlend" (Rive). Satu pintu buat profil, Ruang Ganti, undangan, dan Lobi.
 * - prefers-reduced-motion / Save-Data → pose diam (docs/moments.md).
 * - file .riv gagal → `fallbackImage`, kalau nggak ada → kosong (halaman tetap jalan).
 */
export function Character2D({ fallbackImage, fallback, still, className, onLoadError, ...props }: Character2DProps) {
  const t = useTranslations('character');
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  let content = null;
  if (failed) {
    content = fallback ? (
      fallback
    ) : fallbackImage ? (
      // eslint-disable-next-line @next/next/no-img-element -- render pose dari Storage, ukurannya udah pas
      <img src={fallbackImage} alt={t('stillAlt')} className="size-full object-contain object-bottom" />
    ) : null;
  } else if (reduced !== null) {
    content = (
      <RiveCharacter
        {...props}
        still={still ?? reduced}
        className="size-full"
        onLoadError={() => {
          setFailed(true);
          onLoadError?.();
        }}
      />
    );
  }

  return (
    <div className={cx('relative', className)} role="img" aria-label={t('stillAlt')} aria-busy={reduced === null || undefined}>
      {content}
    </div>
  );
}
