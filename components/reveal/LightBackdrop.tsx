'use client';

import { useEffect, useRef } from 'react';
import { cx } from '@/components/ui/cx';
import { hexToRgb, lightGrid, mix, type Rgb } from '@/lib/share/render/light';

const CHARCOAL: Rgb = [33, 40, 48];
/** 72 baris: satu pixel lampu ≈ 1,5–2 sel avatar, jadi lampu kerasa "di belakang" tanpa beda gaya. */
const ROWS = 72;

/**
 * Lampu panggung dua warna (B3): cahaya warna selera A dari kiri bawah dan B dari kanan bawah, dipecah jadi pixel +
 * dither Bayer (sama dengan lampu kartu share, lib/share/render/light.ts). Digambar sekali ke canvas kecil
 * (48 baris), diperbesar `pixelated`. Ukuran kolom ikut rasio layar biar pixelnya tetap kotak.
 */
export function LightBackdrop({
  colorA,
  colorB,
  level,
  stars = true,
  className,
}: {
  colorA: string;
  colorB: string;
  level: 0 | 1 | 2;
  /** Bintang di pojok atas. Matikan di bingkai sempit (cerita B4): pixelnya jadi kegedean. */
  stars?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;
    const draw = () => {
      const { width, height } = box.getBoundingClientRect();
      if (!width || !height) return;
      const cols = Math.max(24, Math.round((ROWS * width) / height));
      const a = hexToRgb(colorA);
      const b = hexToRgb(colorB);
      const grid = lightGrid({
        width: cols,
        height: ROWS,
        cell: 1,
        a: { x: cols * 0.1, y: ROWS * 1.06, r: ROWS * 0.72, power: 0.9 },
        b: { x: cols * 0.9, y: ROWS * 1.06, r: ROWS * 0.72, power: 0.9 },
        stops: [a, mix(a, b, 0.5), b],
        background: CHARCOAL,
        // Bintang kecil cuma di pojok atas, jauh dari angka skor di tengah.
        stars: stars
          ? [
              { x: cols * 0.08, y: ROWS * 0.07 },
              { x: cols * 0.17, y: ROWS * 0.16 },
              { x: cols * 0.86, y: ROWS * 0.05 },
              { x: cols * 0.93, y: ROWS * 0.19 },
            ]
          : [],
      });
      canvas.width = grid.cols;
      canvas.height = grid.rows;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = ctx.createImageData(grid.cols, grid.rows);
      for (let i = 0, j = 0; i < grid.rgb.length; i += 3, j += 4) {
        img.data[j] = grid.rgb[i]!;
        img.data[j + 1] = grid.rgb[i + 1]!;
        img.data[j + 2] = grid.rgb[i + 2]!;
        img.data[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    return () => ro.disconnect();
  }, [colorA, colorB, stars]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cx('mb-pixelated absolute inset-0 size-full transition-opacity duration-700', className)}
      style={{ opacity: level === 0 ? 0 : level === 1 ? 0.55 : 1, transitionTimingFunction: 'steps(5, end)' }}
    />
  );
}
