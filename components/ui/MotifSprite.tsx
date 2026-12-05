import { motifSprite, spriteRuns, type Motif, type SpriteKey } from '@/lib/share/templates/sprites';
import { cx } from './cx';

/**
 * Sprite pixel yang sama dengan kartu share (lib/share/templates/sprites.ts), buat empty state & spesimen.
 * Bagian berwarna ikut aksen A/B (var CSS), jadi otomatis pakai warna selera kalau ada `accentStyle`.
 */
const FILL: Record<SpriteKey, string> = {
  outline: 'var(--mb-ink)',
  light: 'var(--mb-ivory)',
  lightShade: '#CFC9BE',
  gold: '#E9B949',
  goldShade: '#B8862D',
  a: 'var(--mb-a)',
  aShade: 'color-mix(in oklch, var(--mb-a) 72%, black)',
  b: 'var(--mb-b)',
  bShade: 'color-mix(in oklch, var(--mb-b) 72%, black)',
  ink: 'var(--mb-ink)',
};

export function MotifSprite({ motif, className, label }: { motif: Motif; className?: string; label?: string }) {
  const grid = motifSprite(motif);
  const w = grid[0]?.length ?? 1;
  return (
    <svg
      viewBox={`0 0 ${w} ${grid.length}`}
      shapeRendering="crispEdges"
      className={cx('h-auto', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {spriteRuns(grid).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={FILL[r.key]} />
      ))}
    </svg>
  );
}
