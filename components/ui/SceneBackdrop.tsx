import { ART, PixelArt } from './PixelArt';
import { cx } from './cx';

/**
 * Latar adegan bioskop pixel yang sama dengan hero landing (WebP animasi; `prefers-reduced-motion` dapet frame diam),
 * buat halaman yang kerasa sepi: login, beranda, profil publik. Murni dekorasi: `aria-hidden`, nggak bisa diklik,
 * digelapin ke warna latar biar teks & kartu di atasnya tetap kebaca.
 *
 * Induknya wajib `relative isolate` dan selebar layar (latar ini `-z-10` di dalam stacking context induk).
 * - default: pita di atas halaman yang memudar ke latar.
 * - `fill`: nutup seluruh tinggi induk (halaman satu layar, mis. login).
 */
export function SceneBackdrop({ fill = false, className }: { fill?: boolean; className?: string }) {
  return (
    <div
      aria-hidden
      className={cx(
        'pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden',
        fill ? 'bottom-0' : 'h-[min(88svh,820px)]',
        className,
      )}
    >
      <PixelArt
        src={ART.theater.src}
        stillSrc={ART.theater.still}
        width={ART.theater.width}
        height={ART.theater.height}
        alt=""
        priority={fill}
        className="h-full w-full object-cover object-[54%_100%] sm:object-[50%_70%]"
      />
      <div className={cx('absolute inset-0', fill ? 'bg-bg/70' : 'bg-bg/65')} />
      {/* Atas: pudar penuh ke latar biar gambar logo (latar arang) di header nggak kelihatan kotaknya (docs/brand.md). */}
      {!fill && <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-bg to-transparent" />}
      <div className={cx('absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg to-transparent', fill ? 'h-1/3' : 'h-1/2')} />
    </div>
  );
}
