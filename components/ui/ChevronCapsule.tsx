import { cx } from './cx';

/** Kapsul chevron kecil di ujung tombol keycap (docs/design.md › Tombol). Dekoratif. */
export function ChevronCapsule({ direction = 'right', className }: { direction?: 'right' | 'left' | 'down'; className?: string }) {
  const rotate = direction === 'left' ? 'rotate-180' : direction === 'down' ? 'rotate-90' : '';
  return (
    <span
      aria-hidden
      className={cx('inline-flex h-4 w-3 shrink-0 items-center justify-center rounded-full border border-current/25', className)}
    >
      <svg viewBox="0 0 6 8" className={cx('h-2 w-1.5', rotate)} shapeRendering="crispEdges">
        <path d="M1 0h1v1h1v1h1v1h1v2H4v1H3v1H2v1H1V6h1V5h1V3H2V2H1z" fill="currentColor" />
      </svg>
    </span>
  );
}
