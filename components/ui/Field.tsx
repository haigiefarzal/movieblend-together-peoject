import type { ReactNode } from 'react';
import { cx } from './cx';

/** Kontrol form standar Midnight Pixel: tinggi 48 px (target sentuh), radius kontrol 8, fokus = garis gading. */
export const inputClass =
  'h-12 w-full min-w-0 rounded-control border border-line-strong bg-surface px-4 text-base text-text placeholder:text-subtle ' +
  'transition-colors focus:border-text focus:outline-none disabled:opacity-50 aria-[invalid=true]:border-accent-a';

export const selectClass = cx(inputClass, 'appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10 mb-select');

/** Label + bantuan + kontrol. `htmlFor` wajib nyambung ke id kontrol biar pembaca layar ngerti. */
export function Field({
  id,
  label,
  help,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  help?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className="text-xs leading-relaxed text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

/** Status kecil di samping tombol simpan ("Tersimpan", error). `role=status` biar diumumin tanpa rebut fokus. */
export function FormStatus({ tone = 'muted', children }: { tone?: 'muted' | 'error'; children: ReactNode }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={cx('text-sm', tone === 'error' ? 'text-text' : 'text-muted')}>
      {tone === 'error' && <span aria-hidden className="mr-1.5 inline-block size-2 rounded-[2px] bg-accent-a align-middle" />}
      {children}
    </p>
  );
}
