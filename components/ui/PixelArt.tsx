import { cx } from './cx';

/**
 * Gambar pixel art (public/art, public/items/frames) diperbesar tanpa blur. Sengaja `<img>` biasa, bukan next/image:
 * file aslinya kecil (beberapa KB) dan optimizer bakal nge-blur/ngubah ukuran.
 */
export function PixelArt({
  src,
  width,
  height,
  alt,
  className,
  priority,
  stillSrc,
}: {
  src: string;
  /** Frame diam buat `prefers-reduced-motion` (kalau `src` = WebP animasi). */
  stillSrc?: string;
  /** Ukuran asli file (piksel), buat rasio & cegah layout geser. */
  width: number;
  height: number;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- pixel art harus tampil apa adanya (lihat komentar di atas)
    <img
      src={src}
      width={width}
      height={height}
      alt={alt}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      draggable={false}
      className={cx('mb-pixelated select-none', className)}
    />
  );
  if (!stillSrc) return img;
  return (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet={stillSrc} />
      {img}
    </picture>
  );
}

/** Ukuran asli aset adegan (scripts/art/scenes.ts, theater.ts). */
export const ART = {
  city: { src: '/art/city.png', width: 240, height: 150 },
  rooftop: { src: '/art/rooftop.png', width: 240, height: 120 },
  /** scripts/art/theater.ts: dua orang nonton dari belakang (WebP animasi + frame diam). */
  theater: { src: '/art/theater.webp', still: '/art/theater-still.webp', width: 384, height: 216 },
} as const;

export const BACKDROP = { width: 48, height: 60 } as const;
export const backdropSrc = (slug: string) => `/art/backdrops/${/^[a-z0-9-]+$/.test(slug) ? slug : 'cinema-seats'}.png`;
