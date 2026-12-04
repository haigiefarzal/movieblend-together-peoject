import type { CSSProperties } from 'react';
import { cx } from '@/components/ui/cx';
import { GRID_H, GRID_W } from './art';
import type { ArmPose } from './art';
import { CLIP_TIMING, composeAvatar, headshotGrid, HEADSHOT, runs, type AvatarLook, type Clip } from './compose';
import { avatarPalette } from './palette';

export interface PixelAvatarProps extends AvatarLook {
  skinTone?: string | null;
  signatureColor?: string | null;
  clip?: Clip;
  /** true = pose diam (frame pertama). Tanpa JS juga diam otomatis lewat CSS kalau prefers-reduced-motion. */
  still?: boolean;
  /** Cuma kepala + bahu (PFP). */
  headshot?: boolean;
  /** Cermin horizontal (karakter kanan di momen berdua). */
  flip?: boolean;
  /** Lengan momen berdua (B3). Lengan "dekat" = yang ngadep partner. */
  arms?: ArmPose;
  /** Kepala miring ke arah partner, 0..2 sel. */
  lean?: number;
  className?: string;
  style?: CSSProperties;
  /** Teks alternatif; kosong = dekoratif (aria-hidden). */
  label?: string;
}

/**
 * Avatar pixel (SVG, bisa dirender di server). Frame klip diganti pakai CSS `steps`, jadi nggak ada JS/render loop.
 * Satu sel = satu unit viewBox; ukuran tampil diatur dari luar (lebar/tinggi CSS).
 */
export function PixelAvatar({
  skinTone,
  signatureColor,
  clip = 'idle',
  still = false,
  headshot = false,
  flip = false,
  arms,
  lean,
  className,
  style,
  label,
  ...look
}: PixelAvatarProps) {
  const pal = avatarPalette({ skinTone, signatureColor });
  const timing = CLIP_TIMING[clip];
  const posed = (arms && arms !== 'down') || (lean ?? 0) > 0;
  // Pose momen nggak napas (lihat compose), jadi frame idle/duduk kedua sama persis: cukup satu.
  const count = still || (posed && (clip === 'idle' || clip === 'sit')) ? 1 : timing.frames;
  const w = headshot ? HEADSHOT.size : GRID_W;
  const h = headshot ? HEADSHOT.size : GRID_H;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={cx('mb-pixel-avatar', className)}
      style={{ ...style, ...(flip ? { transform: 'scaleX(-1)' } : null) }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: count }, (_, f) => {
        const grid = composeAvatar(look, clip, f, { arms, lean });
        const cells = runs(headshot ? headshotGrid(grid) : grid);
        const anim: CSSProperties | undefined =
          count > 1
            ? {
                // Longhand semua (bukan shorthand `animation`), biar React nggak bentrok pas klip ganti di tengah jalan.
                animationName: `mb-frame-${count}`,
                animationDuration: `${timing.ms}ms`,
                animationTimingFunction: 'step-end',
                animationIterationCount: 'infinite',
                animationDelay: `${-(((count - f) % count) * timing.ms) / count}ms`,
              }
            : undefined;
        return (
          <g key={f} className="mb-frame" style={anim}>
            {cells.map((r) => (
              <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={pal[r.key]} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
