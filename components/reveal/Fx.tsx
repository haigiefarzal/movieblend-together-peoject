import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import { FLOOR, type Fx, type LiveFx } from './choreography';
import { PixelSprite } from './PixelSprite';
import {
  DUST,
  EARBUDS,
  HEART,
  KERNEL,
  NOTE,
  REMOTE,
  SEAT,
  SEAT_SPACING,
  SPARK,
  SWEAT,
  TUMBLEWEED,
  TWINKLE,
  spriteOrigin,
  zapCells,
  type SpriteRows,
} from './sprites';

/**
 * Efek momen berdua (B3), digambar di atas panggung pakai unit sel `--u` (lihat .mb-rv-cells di app/globals.css).
 * Mode diam (`still`): cuma efek persist, tanpa animasi.
 */

const u = (n: number) => `calc(var(--u) * ${n})`;
const vars = (style: Record<string, string | number>) => style as CSSProperties;

/** Warna selera dicampur gading biar sprite kecil tetap kebaca di atas arang, warna apa pun. */
const LIGHT_A = 'color-mix(in oklch, var(--mb-a) 72%, #F0EFED)';
const LIGHT_B = 'color-mix(in oklch, var(--mb-b) 72%, #F0EFED)';
/** Hati di atas kepala: merah logo (campuran warna selera bisa jadi hijau zaitun, nggak kebaca "sayang"). */
const HEART_RED = '#E9462E';
const STAR_SPOTS = [
  [-14, 2],
  [13, -1],
  [-8, -4],
  [9, 4],
] as const;
const SEAT_OFFSETS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5] as const;
const LITTER = [-15, -10, -6, -2, 3, 7, 11, 16, -19] as const;

function Sprite({
  rows,
  x,
  y,
  tint,
  outer,
  inner,
  style,
  innerStyle,
}: {
  rows: SpriteRows;
  x: number;
  y: number;
  tint?: Record<string, string>;
  outer?: string;
  inner?: string;
  style?: CSSProperties;
  innerStyle?: CSSProperties;
}) {
  const o = spriteOrigin(rows, x, y);
  return (
    <div className={cx('absolute', outer)} style={{ left: u(o.x), top: u(o.y), width: u(o.w), height: u(o.h), ...style }}>
      <PixelSprite rows={rows} tint={tint} className={cx('block size-full', inner)} style={innerStyle} />
    </div>
  );
}

function FxView({ fx, still }: { fx: Fx; still: boolean }): ReactNode {
  const anim = (cls: string) => (still ? undefined : cls);
  switch (fx.kind) {
    case 'spark':
      return <Sprite rows={SPARK} x={fx.x} y={fx.y} outer="mb-rv-pop-out" />;

    case 'stars':
      return STAR_SPOTS.map(([dx, dy], i) => (
        <Sprite
          key={i}
          rows={TWINKLE}
          x={fx.x + dx}
          y={fx.y + dy}
          outer={anim('mb-rv-pop-in')}
          inner={anim('mb-rv-twinkle')}
          style={{ animationDelay: `${i * 90}ms` }}
          innerStyle={{ animationDelay: `${i * 230}ms` }}
        />
      ));

    case 'kernels': {
      const n = fx.n ?? 4;
      return Array.from({ length: n }, (_, i) => {
        if (fx.x2 !== undefined) {
          // Lemparan: tiap butir nyusul 80 ms, tinggi lengkung selang-seling.
          return (
            <Sprite
              key={i}
              rows={KERNEL}
              x={fx.x}
              y={fx.y}
              style={vars({
                '--dx': u(Math.round(fx.x2 - fx.x)),
                '--h': u(6 + (i % 2) * 2),
                opacity: 0,
                animation: `mb-rv-arc 640ms steps(2, end) ${i * 80}ms forwards`,
              })}
            />
          );
        }
        const spread = i - (n - 1) / 2;
        return (
          <Sprite
            key={i}
            rows={KERNEL}
            x={fx.x}
            y={fx.y}
            style={vars({
              '--dx': u(Math.round(spread * 3)),
              '--dy': u(-(4 + (i % 3) * 2)),
              opacity: 0,
              animation: `mb-rv-burst 900ms steps(6, end) ${i * 30}ms forwards`,
            })}
          />
        );
      });
    }

    case 'hearts': {
      const n = fx.n ?? 3;
      return Array.from({ length: n }, (_, i) => (
        <Sprite
          key={i}
          rows={HEART}
          x={fx.x + (i - (n - 1) / 2) * 8}
          y={fx.y - 2 - (i % 2) * 3}
          tint={{ h: i % 2 ? LIGHT_B : LIGHT_A }}
          style={{ opacity: 0, animation: `mb-rv-rise 1400ms steps(10, end) ${i * 160}ms forwards` }}
        />
      ));
    }

    case 'heart':
      return <Sprite rows={HEART} x={fx.x} y={fx.y} tint={{ h: HEART_RED }} outer={anim('mb-rv-pop-in')} inner={anim('mb-rv-pulse')} />;

    case 'notes': {
      const n = fx.n ?? 3;
      return Array.from({ length: n }, (_, i) => (
        <Sprite
          key={i}
          rows={NOTE}
          x={fx.x - 9 + i * 6}
          y={fx.y - (i % 2) * 3}
          tint={{ w: i % 2 ? LIGHT_B : LIGHT_A }}
          outer={anim('mb-rv-pop-in')}
          inner={anim('mb-rv-bob')}
          style={{ animationDelay: `${i * 120}ms` }}
          innerStyle={{ animationDelay: `${i * 200}ms` }}
        />
      ));
    }

    case 'dust':
      return ([-1, 1] as const).map((side) => (
        <Sprite
          key={side}
          rows={DUST}
          x={fx.x + side * 8}
          y={fx.y}
          innerStyle={side < 0 ? { transform: 'scaleX(-1)' } : undefined}
          style={vars({ '--dx': u(side * 3), animation: `mb-rv-puff 300ms steps(3, end) ${fx.n ?? 1} both` })}
        />
      ));

    case 'sweat':
      return <Sprite rows={SWEAT} x={fx.x} y={fx.y} style={{ animation: 'mb-rv-drip 700ms steps(4, end) both' }} />;

    case 'zap': {
      // Tatapan setrum: zig-zag kuning yang "jalan" (4 frame digeser fase), inti putih berpindah.
      const len = Math.max(1, Math.round((fx.x2 ?? fx.x) - fx.x));
      const frames = still ? 1 : 4;
      return (
        <svg
          viewBox={`0 -1 ${len} 3`}
          shapeRendering="crispEdges"
          className={cx('mb-rv-anim absolute', anim('mb-rv-pop-in'))}
          style={{ left: u(Math.round(fx.x)), top: u(Math.round(fx.y) - 1), width: u(len), height: u(3) }}
          aria-hidden
        >
          {Array.from({ length: frames }, (_, f) => (
            <g
              key={f}
              style={
                frames > 1
                  ? {
                      animationName: 'mb-frame-4',
                      animationDuration: '360ms',
                      animationTimingFunction: 'step-end',
                      animationIterationCount: 'infinite',
                      animationDelay: `${-(((4 - f) % 4) * 90)}ms`,
                    }
                  : undefined
              }
            >
              {zapCells(len, f).map((c) => (
                <rect key={c.x} x={c.x} y={c.y} width={1} height={1} style={{ fill: (c.x + f) % 6 === 0 ? '#F0EFED' : '#E9B949' }} />
              ))}
            </g>
          ))}
        </svg>
      );
    }

    case 'tumbleweed': {
      const o = spriteOrigin(TUMBLEWEED, fx.x, fx.y);
      return (
        <div
          className="absolute"
          style={vars({
            left: u(o.x),
            top: u(o.y),
            width: u(o.w),
            height: u(o.h),
            '--dx': u(Math.round((fx.x2 ?? fx.x) - fx.x)),
            animation: 'mb-rv-roll 1900ms steps(10, end) both',
          })}
        >
          <PixelSprite rows={TUMBLEWEED} className="mb-rv-spin block size-full" />
        </div>
      );
    }

    case 'remote': {
      if (fx.drop) {
        const o = spriteOrigin(REMOTE, fx.x, fx.y);
        // Jatuh sampai baris paling bawah remote nempel di baris kaki (FLOOR - 1).
        const drop = FLOOR - o.y - o.h;
        return <Sprite rows={REMOTE} x={fx.x} y={fx.y} style={vars({ '--drop': u(drop), animation: 'mb-rv-drop 620ms steps(2, end) both' })} />;
      }
      return <Sprite rows={REMOTE} x={fx.x} y={fx.y} style={still ? undefined : { transition: 'left 100ms steps(1, end)' }} />;
    }

    case 'earbuds':
      return <Sprite rows={EARBUDS} x={fx.x} y={fx.y} outer={anim('mb-rv-pop-in')} />;

    case 'seats':
      return SEAT_OFFSETS.map((k) => <Sprite key={k} rows={SEAT} x={fx.x + k * SEAT_SPACING} y={fx.y} outer={anim('mb-rv-in')} />);

    case 'litter':
      // Butir popcorn diam di lantai, posisi tetap (deterministik) di antara dua karakter.
      return LITTER.slice(0, fx.n ?? LITTER.length).map((dx, i) => (
        <Sprite key={i} rows={KERNEL} x={fx.x + dx} y={fx.y} outer={anim('mb-rv-pop-in')} style={{ animationDelay: `${i * 40}ms` }} />
      ));

    case 'tickets':
      return null; // hujan tiket layar penuh: TicketRain di Reveal
  }
}

/** Satu lapisan efek. Kursi di belakang aktor, sisanya di depan. */
export function FxLayer({ items, still, layer }: { items: readonly LiveFx[]; still: boolean; layer: 'back' | 'front' }) {
  return (
    <>
      {items
        .filter(({ fx }) => (fx.kind === 'seats') === (layer === 'back'))
        .map(({ key, fx }) => (
          <Fragment key={key}>
            <FxView fx={fx} still={still} />
          </Fragment>
        ))}
    </>
  );
}
