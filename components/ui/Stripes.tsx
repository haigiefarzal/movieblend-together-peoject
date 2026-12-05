import { cx } from './cx';

/** Garis horizon 6 warna logo (6 px, celah 2 px). Penutup halaman & momen. Dekoratif. */
export function Stripes({ className }: { className?: string }) {
  return <div aria-hidden className={cx('mb-stripes w-full', className)} />;
}
