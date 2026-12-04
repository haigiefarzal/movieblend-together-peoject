import type { HTMLAttributes } from 'react';
import { cx } from './cx';

/**
 * Panel kaca (docs/design.md › Permukaan). CUMA di atas ilustrasi/gambar: blur di atas kanvas polos nggak ada artinya
 * dan boros GPU di HP.
 */
export function GlassPanel({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('mb-glass p-5 sm:p-8', className)} {...rest} />;
}
