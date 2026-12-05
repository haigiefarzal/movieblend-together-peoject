import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { DEFAULT_SIGNATURE, INK, mixHex, safeHex6 } from '@/components/character/pixel/palette';
import { cx } from '@/components/ui/cx';
import type { PublicLoadout } from '@/lib/profile/public';
import type { DecorationFrame } from './wardrobe';

/**
 * PFP bulat + bingkai dekorasi (B5). Bingkai 48 × 48 dengan lubang radius 18 (scripts/art/frames.ts), jadi PFP-nya
 * 36/48 = 75% kotak dan bingkainya ±1,3× PFP. Versi diam lewat `<picture>` + media query reduced-motion: jalan tanpa JS
 * dan bisa dirender server.
 *
 * Belum ada PFP → headshot karakter di atas lingkaran warna selera (sama persis dengan `headshotBlob`, jadi tombol
 * "Bikin PFP dari karakter" hasilnya kelihatan sama).
 */
export function AvatarWithDecoration({
  pfpUrl,
  look,
  signatureColor,
  frame,
  still = false,
  label,
  className,
}: {
  pfpUrl: string | null;
  look: Pick<PublicLoadout, 'hair' | 'outfit' | 'pose' | 'skinTone' | 'equipped'>;
  signatureColor?: string | null;
  frame: DecorationFrame | null;
  /** Paksa versi diam (mis. thumbnail di grid). */
  still?: boolean;
  /** Teks alternatif; kosong = dekoratif. */
  label?: string;
  className?: string;
}) {
  const sig = safeHex6(signatureColor, DEFAULT_SIGNATURE);
  return (
    <div className={cx('relative aspect-square shrink-0', className)} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <div className="absolute inset-[12.5%] overflow-hidden rounded-full bg-[#212830] ring-1 ring-line">
        {pfpUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- PFP dari bucket kita, udah 512 WebP
          <img src={pfpUrl} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <>
            <span aria-hidden className="absolute left-[8%] top-[16%] size-[84%] rounded-full" style={{ background: mixHex(sig, INK, 0.28) }} />
            <PixelAvatar
              headshot
              still
              hair={look.hair}
              outfit={look.outfit}
              pose={look.pose}
              equipped={look.equipped}
              skinTone={look.skinTone}
              signatureColor={sig}
              className="absolute inset-0 size-full"
            />
          </>
        )}
      </div>
      {frame &&
        (still ? (
          // eslint-disable-next-line @next/next/no-img-element -- pixel art kecil, harus pixelated (bukan next/image)
          <img src={frame.still} alt="" className="pointer-events-none absolute inset-0 size-full mb-pixelated" />
        ) : (
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={frame.still} />
            <img src={frame.animated} alt="" className="pointer-events-none absolute inset-0 size-full mb-pixelated" />
          </picture>
        ))}
    </div>
  );
}
