import type { CSSProperties } from 'react';
import { spriteRects, spriteSize, type SpriteRows } from './sprites';

/** Sprite efek (SVG crispEdges). Warna lewat `style.fill` karena sebagian berupa var CSS (warna selera A/B). */
export function PixelSprite({
  rows,
  tint,
  className,
  style,
}: {
  rows: SpriteRows;
  tint?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
}) {
  const { w, h } = spriteSize(rows);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" className={className} style={style} aria-hidden>
      {spriteRects(rows, tint).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} style={{ fill: r.fill }} />
      ))}
    </svg>
  );
}
