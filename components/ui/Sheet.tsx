'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from './cx';

/**
 * Bottom sheet di HP, dialog tengah di layar lebar. Pakai <dialog> native:
 * fokus dikunci, Esc nutup, latar belakang inert — gratis dari browser.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onClick={(e) => {
        // Klik di backdrop (area di luar panel) = tutup.
        if (e.target === e.currentTarget) onClose();
      }}
      className={cx(
        'm-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-visible bg-transparent p-0 text-text',
        'sm:m-auto sm:max-w-lg',
        'backdrop:bg-ink/70 backdrop:backdrop-blur-[2px]',
        'open:animate-[mb-sheet-in_var(--mb-dur-2)_var(--mb-ease-out)] open:backdrop:animate-[mb-fade-in_var(--mb-dur-2)_var(--mb-ease-out)]',
      )}
    >
      <div
        className={cx(
          'flex max-h-[85dvh] flex-col rounded-t-[calc(var(--mb-radius-card)+6px)] border-t border-line-strong bg-surface',
          'pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-card sm:border',
          className,
        )}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line-strong sm:hidden" />
        <header className="flex items-start justify-between gap-4 px-5 pt-4">
          <div>
            <h2 id={titleId} className="font-display text-2xl leading-tight">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="mt-4 overflow-y-auto px-5">{children}</div>
      </div>
    </dialog>
  );
}
