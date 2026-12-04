import type { CSSProperties } from 'react';
import { PixelSprite } from './PixelSprite';
import { TICKET, TICKET_COLORS } from './sprites';

/**
 * Hujan sobekan tiket layar penuh (momen skor 90+ mode partner, docs/moments.md). Posisi & jeda deterministik (tanpa
 * Math.random) biar server/klien sama. Satu sel tiket = --t, jadi tetap pixel di ukuran layar apa pun.
 */
export function TicketRain({ n = 28 }: { n?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden [--t:clamp(5px,1.2vw,9px)]" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const left = (i * 37.7 + 3) % 97;
        const delay = (i * 61) % 900;
        const dur = 1700 + ((i * 113) % 800);
        const style = {
          left: `${left}%`,
          '--sway': `${((i % 5) - 2) * 14}px`,
          animation: `mb-rv-fall ${dur}ms steps(${Math.round(dur / 70)}, end) ${delay}ms both`,
        } as CSSProperties;
        return (
          <div key={i} className="absolute top-0" style={style}>
            <PixelSprite
              rows={TICKET}
              tint={{ x: TICKET_COLORS[i % TICKET_COLORS.length]! }}
              className="mb-rv-spin block"
              style={{ width: 'calc(var(--t) * 5)', height: 'calc(var(--t) * 3)', animationDuration: `${360 + (i % 4) * 90}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
}
