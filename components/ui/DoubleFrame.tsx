import type { HTMLAttributes } from 'react';
import { cx } from './cx';

/** Bingkai ganda: luar gading 4% + garis, dalam permukaan dengan bayangan pendek. Buat diagram tipis & spesimen. */
export function DoubleFrame({ className, innerClassName, children, ...rest }: HTMLAttributes<HTMLDivElement> & { innerClassName?: string }) {
  return (
    <div className={cx('rounded-frame border border-line bg-ivory/[0.04] p-3 sm:p-4', className)} {...rest}>
      <div
        className={cx(
          'rounded-nav bg-surface shadow-[0_1px_1px_rgb(0_0_0/0.3),0_4px_5px_rgb(0_0_0/0.25)]',
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
