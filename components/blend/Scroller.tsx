'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';

/**
 * Baris geser horizontal buat rak (snap per kartu). Di HP digeser jari; di layar lebar ada tombol kiri/kanan (mouse
 * nggak enak geser samping). Area-nya bisa difokus (Tab) lalu digeser pakai panah.
 */
export function Scroller({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const t = useTranslations('shelves');
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    const id = window.setTimeout(update, 0);
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      window.clearTimeout(id);
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className={cx('relative', className)}>
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-text sm:-mx-6 sm:scroll-px-6 sm:px-6"
      >
        {children}
      </div>
      <div className="pointer-events-none absolute -top-14 right-0 hidden gap-2 sm:flex">
        <ArrowButton dir={-1} label={t('prev')} disabled={edge.start} onClick={() => page(-1)} />
        <ArrowButton dir={1} label={t('next')} disabled={edge.end} onClick={() => page(1)} />
      </div>
    </div>
  );
}

function ArrowButton({ dir, label, disabled, onClick }: { dir: 1 | -1; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="pointer-events-auto grid size-11 place-items-center rounded-control border border-line-strong bg-surface text-text transition-opacity hover:bg-surface-2 disabled:opacity-35"
    >
      <svg viewBox="0 0 8 8" className={cx('size-3', dir < 0 && 'rotate-180')} shapeRendering="crispEdges" aria-hidden>
        <path d="M2 0h2v1h1v1h1v1h1v2H6v1H5v1H4v1H2V7h1V6h1V5h1V3H4V2H3V1H2z" fill="currentColor" />
      </svg>
    </button>
  );
}

/** Lebar satu kartu di baris rak. */
export const SHELF_ITEM = 'w-[min(16rem,74vw)] shrink-0 snap-start';
