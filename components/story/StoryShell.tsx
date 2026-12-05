'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';

export interface StoryShellSlide {
  key: string;
  /** 0 = nggak maju sendiri. */
  durationMs: number;
  /** Ringkasan buat pembaca layar (diumumkan tiap ganti slide). */
  srText: string;
  /** Latar slide (penuh di bawah konten). */
  backdrop?: ReactNode;
  content: ReactNode;
}

/**
 * Cerita layar penuh ala Wrapped (B4), generik: progress bersegmen di atas, tap kiri = mundur, tap kanan = maju,
 * tahan = jeda, tombol jeda/lanjut + tutup, panah keyboard, Escape = tutup. Dialog native (`showModal`): fokus kekunci,
 * sisa halaman inert. Maju sendiri cuma kalau nggak `prefers-reduced-motion` (WCAG 2.2.2: konten bergerak bisa dijeda);
 * tab disembunyiin / jendela nggak kelihatan juga ngejeda.
 *
 * Waktu slide dipegang animasi CSS segmen yang aktif (`animation-play-state` buat jeda, `animationend` buat maju),
 * jadi nggak ada timer JS yang bisa geser.
 */
export function StoryShell({
  open,
  onClose,
  onClosed,
  label,
  header,
  slides,
  initial = 0,
}: {
  open: boolean;
  onClose: () => void;
  /** Dipanggil setelah dialog bener-bener ketutup (browser udah balikin fokus), buat mindahin fokus. */
  onClosed?: () => void;
  label: string;
  /** Baris kecil di atas (mis. nama berdua). */
  header?: ReactNode;
  slides: StoryShellSlide[];
  initial?: number;
}) {
  const t = useTranslations('story');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hidden, setHidden] = useState(false);
  // Dibaca langsung (bukan setelah effect): tombol jeda yang hilang belakangan bakal ngebuang fokus ke <body>.
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const last = slides.length - 1;
  const current = slides[Math.min(index, last)];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Fokus awal ke dialognya sendiri (pembaca layar baca labelnya), Tab lanjut ke tombol.
      dialog.focus();
    }
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onVis = () => setHidden(document.hidden);
    const onMq = () => setReduced(mq.matches);
    const id = window.setTimeout(onVis, 0);
    mq.addEventListener('change', onMq);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(id);
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const go = useCallback(
    (to: number) => {
      setIndex(Math.max(0, Math.min(last, to)));
    },
    [last],
  );

  // Panah kiri/kanan di mana pun fokusnya (selama cerita kebuka).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      setIndex((i) => Math.max(0, Math.min(last, i + (e.key === 'ArrowRight' ? 1 : -1))));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, last]);

  const autoplay = !reduced && (current?.durationMs ?? 0) > 0;
  const frozen = paused || holding || hidden;

  const startHold = () => {
    held.current = false;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      held.current = true;
      setHolding(true);
    }, 220);
  };
  const endHold = () => {
    window.clearTimeout(holdTimer.current);
    setHolding(false);
  };
  const tap = (dir: 1 | -1) => {
    // Habis ditahan = cuma jeda sementara, jangan pindah slide.
    if (held.current) {
      held.current = false;
      return;
    }
    go(index + dir);
  };

  if (!current) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-ink p-0 text-text outline-none backdrop:bg-ink"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClosed}
      tabIndex={-1}
    >
      {open ? (
        <div className="relative mx-auto flex h-full w-full max-w-[min(100vw,calc(100dvh*0.5625))] flex-col overflow-hidden bg-charcoal [container-type:inline-size]">
          {/* Latar slide */}
          <div key={`bg-${current.key}`} className="absolute inset-0">
            {current.backdrop}
          </div>

          {/* Kepala: segmen + tombol */}
          <div className="relative z-20 flex flex-col gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <ol className="flex gap-1" aria-label={t('progress', { current: index + 1, total: slides.length })}>
              {slides.map((s, i) => (
                <li key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-ivory/25">
                  {i < index || (i === index && !autoplay) ? (
                    <span className="block h-full w-full bg-ivory" />
                  ) : i === index ? (
                    <span
                      key={`fill-${index}`}
                      className="block h-full w-full origin-left bg-ivory"
                      style={{
                        animationName: 'mb-story-fill',
                        animationDuration: `${s.durationMs}ms`,
                        animationTimingFunction: 'linear',
                        animationFillMode: 'forwards',
                        animationPlayState: frozen ? 'paused' : 'running',
                      }}
                      onAnimationEnd={() => go(index + 1)}
                    />
                  ) : null}
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 truncate text-xs text-ivory/80">{header}</div>
              {autoplay && (
                <IconButton label={paused ? t('play') : t('pause')} onClick={() => setPaused((p) => !p)}>
                  {paused ? (
                    <path d="M2 1h1v6H2zM3 2h1v4H3zM4 3h1v2H4zM5 3.5h1v1H5z" fill="currentColor" />
                  ) : (
                    <path d="M2 1h1.5v6H2zM4.5 1H6v6H4.5z" fill="currentColor" />
                  )}
                </IconButton>
              )}
              <IconButton label={t('close')} onClick={onClose}>
                <path d="M1 1h1v1H1zM2 2h1v1H2zM3 3h2v2H3zM5 2h1v1H5zM6 1h1v1H6zM2 5h1v1H2zM1 6h1v1H1zM5 5h1v1H5zM6 6h1v1H6z" fill="currentColor" />
              </IconButton>
            </div>
          </div>

          {/* Konten slide */}
          <div key={current.key} className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
            {current.content}
          </div>

          {/* Zona tap: kiri 1/3 mundur, kanan 2/3 maju; tahan = jeda. Konten slide di atasnya tembus klik
              (pointer-events-none), kecuali tombol & link di dalam slide. */}
          <div className="absolute inset-x-0 top-16 bottom-0 z-[5] flex">
            <TapZone className="w-1/3" label={t('prev')} disabled={index === 0} onTap={() => tap(-1)} onHold={startHold} onRelease={endHold} />
            <TapZone className="flex-1" label={t('next')} disabled={index === last} onTap={() => tap(1)} onHold={startHold} onRelease={endHold} />
          </div>

          <p className="sr-only" aria-live="polite" aria-atomic>
            {t('progress', { current: index + 1, total: slides.length })}. {current.srText}
          </p>
        </div>
      ) : null}

      {/* Panah samping di layar lebar */}
      {open ? (
        <div className="pointer-events-none fixed inset-y-0 left-1/2 hidden w-[min(100vw,calc(100dvh*0.5625+9rem))] -translate-x-1/2 items-center justify-between md:flex">
          <SideArrow dir={-1} label={t('prev')} disabled={index === 0} onClick={() => go(index - 1)} />
          <SideArrow dir={1} label={t('next')} disabled={index === last} onClick={() => go(index + 1)} />
        </div>
      ) : null}
    </dialog>
  );
}

/**
 * Zona tap. Di slide pertama/terakhir jadi `aria-disabled` (bukan `disabled`): tombol yang fokus lalu di-disable bikin
 * fokus keyboard jatuh ke luar (WCAG 2.4.3). Tahan = jeda tetap jalan di zona mana pun.
 */
function TapZone({
  className,
  label,
  disabled,
  onTap,
  onHold,
  onRelease,
}: {
  className: string;
  label: string;
  disabled: boolean;
  onTap: () => void;
  onHold: () => void;
  onRelease: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cx(
        'h-full cursor-default select-none outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]',
        'focus-visible:ring-2 focus-visible:ring-ivory/70 focus-visible:ring-inset',
        className,
      )}
      onPointerDown={onHold}
      onPointerUp={onRelease}
      onPointerLeave={onRelease}
      onPointerCancel={onRelease}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!disabled) onTap();
      }}
    />
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-full text-ivory transition-colors hover:bg-ivory/10 focus-visible:ring-2 focus-visible:ring-ivory"
    >
      <svg viewBox="0 0 8 8" className="size-4" shapeRendering="crispEdges" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

/** Panah samping (layar lebar). Sama dengan zona tap: `aria-disabled` biar fokus nggak hilang di ujung cerita. */
function SideArrow({ dir, label, disabled, onClick }: { dir: 1 | -1; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className="pointer-events-auto grid size-12 place-items-center rounded-full border border-ivory/25 bg-ink/60 text-ivory transition-opacity hover:bg-ivory/10 focus-visible:ring-2 focus-visible:ring-ivory aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-ink/60"
    >
      <svg viewBox="0 0 8 8" className={cx('size-3.5', dir < 0 && 'rotate-180')} shapeRendering="crispEdges" aria-hidden>
        <path d="M2 0h2v1h1v1h1v1h1v2H6v1H5v1H4v1H2V7h1V6h1V5h1V3H4V2H3V1H2z" fill="currentColor" />
      </svg>
    </button>
  );
}
