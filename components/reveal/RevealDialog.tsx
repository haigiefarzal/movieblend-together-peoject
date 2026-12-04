'use client';

import { useEffect, useId, useRef } from 'react';
import { Reveal, type RevealHandle, type RevealProps } from './Reveal';

export type RevealDialogProps = Omit<RevealProps, 'titleId' | 'descId' | 'ref' | 'onClose' | 'onReplay'> & {
  open: boolean;
  /** Naik tiap putar ulang (Reveal dipasang ulang dari awal). */
  run: number;
  onClose: () => void;
  onReplay: () => void;
  /** Dipanggil setelah dialog bener-bener ketutup (browser udah balikin fokus), buat mindahin fokus. */
  onClosed?: () => void;
};

/**
 * Reveal layar penuh di dialog native (`showModal`): fokus kekunci di dalam, sisa halaman inert, scroll halaman dikunci.
 * Escape pertama = lewati ke pose akhir, Escape lagi = tutup.
 */
export function RevealDialog({ open, run, onClose, onReplay, onClosed, ...reveal }: RevealDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const revealRef = useRef<RevealHandle>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-ink p-0 text-text backdrop:bg-ink"
      onCancel={(e) => {
        e.preventDefault();
        if (revealRef.current && !revealRef.current.isDone()) revealRef.current.skip();
        else onClose();
      }}
      onClose={onClosed}
    >
      {open ? <Reveal key={run} ref={revealRef} {...reveal} onClose={onClose} onReplay={onReplay} titleId={titleId} descId={descId} /> : null}
    </dialog>
  );
}
