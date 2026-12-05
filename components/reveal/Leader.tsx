'use client';

import { useEffect, useState } from 'react';
import { LEADER, LEADER_SLICES, leaderCells, type Run } from './leader';
import { COUNT_MS } from './timeline';

const GEO = leaderCells();

function Runs({ runs }: { runs: readonly Run[] }) {
  return runs.map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} />);
}

/**
 * Hitung mundur ala pita pembuka film (B3): bingkai monokrom, dua cincin, garis bidik, sapuan jarum 12 langkah per detik,
 * angka pixel (Jersey 10), kilatan tiap ganti angka, pita sprocket + goresan di pinggir. Sengaja tanpa warna selera:
 * warna baru "nyala" pas lampu panggung naik setelah hitungan selesai.
 */
export function Leader({ count, origin }: { count: 3 | 2 | 1; origin: number }) {
  const [slice, setSlice] = useState(0);

  useEffect(() => {
    const tick = () => {
      const t = Math.max(0, performance.now() - origin);
      setSlice(Math.floor(((t % COUNT_MS) / COUNT_MS) * LEADER_SLICES));
    };
    const id = window.setInterval(tick, COUNT_MS / LEADER_SLICES / 2);
    return () => window.clearInterval(id);
  }, [origin]);

  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden" aria-hidden>
      <Sprockets side="left" />
      <Sprockets side="right" />
      {/* Goresan & debu pita */}
      <span className="absolute inset-y-0 w-px bg-ivory" style={{ animation: 'mb-rv-scratch 1.1s steps(1, end) infinite' }} />
      <span className="absolute inset-y-0 w-px bg-ivory" style={{ animation: 'mb-rv-scratch 1.7s steps(1, end) -0.6s infinite' }} />
      <span className="absolute left-0 top-0 size-1.5 bg-ivory" style={{ animation: 'mb-rv-speck 0.9s steps(1, end) infinite' }} />
      <span className="absolute left-0 top-0 size-1 bg-ivory" style={{ animation: 'mb-rv-speck 1.3s steps(1, end) -0.4s infinite' }} />

      <div className="mb-flicker relative grid w-[min(68vmin,340px)] place-items-center">
        <svg viewBox={`0 0 ${LEADER} ${LEADER}`} shapeRendering="crispEdges" className="block w-full">
          <rect width={LEADER} height={LEADER} rx={2} fill="#2a323c" />
          {GEO.slices.map((runs, s) => (
            <g key={s} fill="#4a5562" visibility={s <= slice ? 'visible' : 'hidden'}>
              <Runs runs={runs} />
            </g>
          ))}
          <g fill="#6d7682">
            <Runs runs={GEO.cross} />
          </g>
          <g fill="#B7BBC2">
            <Runs runs={GEO.rings} />
          </g>
        </svg>
        <span className="absolute font-pixel text-[min(30vmin,150px)] leading-none text-ivory [text-shadow:0.06em_0.06em_0_var(--mb-ink)]">
          {count}
        </span>
        <span key={count} className="mb-rv-flash absolute inset-0 rounded-[6%] bg-ivory" />
      </div>
    </div>
  );
}

function Sprockets({ side }: { side: 'left' | 'right' }) {
  return (
    <span
      className="absolute inset-y-0 w-7 sm:w-9"
      style={{
        [side]: 0,
        backgroundColor: '#0f1317',
        backgroundImage: 'linear-gradient(to bottom, #2f3842 0 16px, transparent 16px 32px)',
        backgroundSize: '12px 32px',
        backgroundRepeat: 'repeat-y',
        backgroundPosition: 'center 0',
        animation: 'mb-rv-sprocket 250ms steps(4, end) infinite',
      }}
    />
  );
}
