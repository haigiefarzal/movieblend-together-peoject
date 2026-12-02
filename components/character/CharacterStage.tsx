'use client';

// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
// Disimpan kalau balik ke 3D; jangan dipakai di halaman baru.

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Component, useRef, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import type { CharacterCanvasProps } from '@/three/CharacterCanvas';
import type { RenderMode } from '@/three/device';
import { useInView, useRenderMode } from './useRenderMode';

// Canvas R3F selalu client-only (CLAUDE.md). Chunk three.js baru diunduh pas kanvas beneran dibutuhin.
const CharacterCanvas = dynamic(() => import('@/three/CharacterCanvas'), { ssr: false, loading: () => null });

export interface CharacterStageProps extends Omit<CharacterCanvasProps, 'className'> {
  /** Render Blender buat HP lemah / tanpa WebGL2. */
  video?: string;
  /** Gambar pose akhir (PNG/WebP). Dipakai buat mode diam & poster video. */
  still?: string;
  /** Paksa satu mode (lab/QA). */
  mode?: RenderMode;
  className?: string;
}

/**
 * Pembungkus karakter di luar <Canvas>. Milih sendiri:
 * 3D (perangkat oke) → video MP4 (HP lemah) → pose diam (prefers-reduced-motion / Save-Data).
 * Kanvas cuma dimuat pas elemen udah deket layar. Kalau GLB gagal dimuat, turun ke video/gambar.
 */
export function CharacterStage({ video, still, mode: forced, className, ...props }: CharacterStageProps) {
  const t = useTranslations('character');
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const mode = useRenderMode(!!video, forced);

  const flat = video ? (
    <video
      className="size-full object-contain"
      src={video}
      poster={still}
      autoPlay
      muted
      loop
      playsInline
      aria-label={t('videoLabel')}
    />
  ) : still ? (
    // eslint-disable-next-line @next/next/no-img-element -- render pose dari Storage, ukurannya udah pas
    <img className="size-full object-contain" src={still} alt={t('stillAlt')} />
  ) : null;

  let content: ReactNode = null;
  if (mode === 'video') content = flat;
  else if (mode === 'still') {
    // Pose diam: pakai gambar kalau ada; kalau nggak, kanvas 3D yang dibekuin (tanpa gerak).
    content = still ? (
      // eslint-disable-next-line @next/next/no-img-element -- lihat di atas
      <img className="size-full object-contain" src={still} alt={t('stillAlt')} />
    ) : inView ? (
      <CanvasBoundary fallback={null}>
        <CharacterCanvas {...props} paused className="size-full" />
      </CanvasBoundary>
    ) : null;
  } else if (mode === 'canvas' && inView) {
    content = (
      <CanvasBoundary fallback={flat}>
        <CharacterCanvas {...props} className="size-full" />
      </CanvasBoundary>
    );
  }

  return (
    <div
      ref={ref}
      className={cx('relative', className)}
      aria-busy={mode === null || undefined}
      data-render-mode={mode ?? 'pending'}
    >
      {content}
      {mode === null && <span className="sr-only">{t('loading')}</span>}
    </div>
  );
}

/** Kalau GLB 404 / WebGL hilang, jangan bikin satu halaman crash. */
class CanvasBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== 'production') console.error('[CharacterStage]', error);
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
