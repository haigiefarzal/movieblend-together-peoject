'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import type { AvatarLook } from '@/components/character/pixel/compose';
import { cx } from '@/components/ui/cx';
import { FLOOR, STAGE, finalBeat, liveFx, moveMs, stageScript, type Actor, type LiveFx } from './choreography';
import { FxLayer } from './Fx';
import type { MomentCell } from './moments';

export interface StageMember {
  look: AvatarLook;
  skinTone?: string | null;
  signatureColor?: string | null;
}

export interface DuoStageProps {
  cell: MomentCell;
  a: StageMember;
  b: StageMember;
  /** play = jalanin skrip dari `origin`; still = pose akhir diam (reduced motion, dilewati, kartu, lab). */
  mode: 'play' | 'still';
  /** performance.now() saat fase `enter` mulai. Kosong = mulai sekarang. */
  origin?: number;
  className?: string;
  style?: CSSProperties;
  /** Teks alternatif panggung; kosong = dekoratif. */
  label?: string;
}

const u = (n: number) => `calc(var(--u) * ${n})`;
/** Satu sel = 1/28 tinggi avatar (dipakai animasi loncat lewat Web Animations, tanpa var CSS). */
const CELL_Y = 100 / 28;
const HOP: Keyframe[] = [0, -1, -2, -1, 0].map((c, i, all) => ({
  transform: `translateY(${c * CELL_Y}%)`,
  offset: i / (all.length - 1),
  easing: 'steps(1, end)',
}));
/** Pinggir panggung memudar bertingkat (bukan gradasi halus), biar aktor masuk dari "gelap", bukan kepotong. */
const EDGE_MASK =
  'linear-gradient(90deg, transparent 0 3%, rgb(0 0 0 / 0.35) 3% 5%, rgb(0 0 0 / 0.7) 5% 7%, #000 7% 93%, rgb(0 0 0 / 0.7) 93% 95%, rgb(0 0 0 / 0.35) 95% 97%, transparent 97%)';

/**
 * Panggung momen berdua (B3) pakai avatar pixel. Satu sel panggung = satu sel avatar, aktor pindah per sel (`steps`),
 * klip jalan/duduk dari CSS avatar, loncat lewat Web Animations, efek dari choreography.ts.
 * Nanti kalau `character.riv` ada, artboard `Duo` bisa gantiin panggung ini (docs/characters.md).
 */
export function DuoStage({ cell, a, b, mode, origin, className, style, label }: DuoStageProps) {
  const script = stageScript(cell);
  const final = finalBeat(cell);
  const [idx, setIdx] = useState(0);
  const still = mode === 'still';

  // Dependensi primitif (cell, bukan array skrip) biar timer nggak dipasang ulang tiap ganti beat.
  useEffect(() => {
    if (mode !== 'play') return;
    const start = origin ?? performance.now();
    const timers = stageScript(cell).map((beat, i) => window.setTimeout(() => setIdx(i), Math.max(0, start + beat.at - performance.now())));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [mode, origin, cell]);

  const beat = still ? final : script[idx]!;
  const prev = still ? undefined : script[idx - 1];
  const next = still ? undefined : script[idx + 1];
  const budget = next ? next.at - beat.at : 800;
  const fx: LiveFx[] = still ? (final.fx ?? []).map((f) => ({ key: f.id ?? `p-${f.kind}-${f.x}-${f.y}`, fx: f })) : liveFx(script, idx);
  const frontB = beat.front === 'b';

  return (
    <div
      className={cx('mb-rv-stage relative aspect-[72/48] w-full overflow-hidden', className)}
      style={{ ...style, maskImage: EDGE_MASK, WebkitMaskImage: EDGE_MASK }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div className="mb-rv-cells">
        <Floor draw={!still} />
        <FxLayer items={fx} still={still} layer="back" />
        <ActorView actor={beat.a} prev={prev?.a} budget={budget} member={a} still={still} z={frontB ? 1 : 2} beatKey={idx} />
        <ActorView actor={beat.b} prev={prev?.b} budget={budget} member={b} still={still} z={frontB ? 2 : 1} beatKey={idx} flip />
        <FxLayer items={fx} still={still} layer="front" />
      </div>
    </div>
  );
}

function Floor({ draw }: { draw: boolean }) {
  return (
    <>
      <div className={cx('absolute inset-x-0', draw && 'mb-rv-draw')} style={{ top: u(FLOOR), height: u(1), background: 'var(--mb-blend)' }} />
      <div className="absolute inset-x-0" style={{ top: u(FLOOR + 1), height: u(1), background: 'rgb(240 239 237 / 0.06)' }} />
      <div className="absolute inset-x-0" style={{ top: u(FLOOR + 2), height: u(1), background: 'rgb(240 239 237 / 0.03)' }} />
    </>
  );
}

function ActorView({
  actor,
  prev,
  budget,
  member,
  still,
  z,
  beatKey,
  flip = false,
}: {
  actor: Actor;
  prev?: Actor;
  budget: number;
  member: StageMember;
  still: boolean;
  z: number;
  beatKey: number;
  flip?: boolean;
}) {
  const hopRef = useRef<HTMLDivElement>(null);
  const from = prev?.x ?? actor.x;
  const cells = Math.abs(actor.x - from);
  const ms = still ? 0 : moveMs(from, actor.x, budget);
  const hop = still ? 0 : (actor.hop ?? 0);

  useEffect(() => {
    const el = hopRef.current;
    if (!hop || !el || typeof el.animate !== 'function') return;
    const run = el.animate(HOP, { duration: 300, iterations: hop });
    return () => run.cancel();
  }, [beatKey, hop]);

  const style: CSSProperties = {
    top: u(STAGE.top),
    width: u(22),
    height: u(28),
    zIndex: z,
    transform: `translateX(${u(actor.x)})`,
    transition: ms ? `transform ${ms}ms steps(${cells}, end)` : undefined,
  };

  return (
    <div className="absolute left-0" style={style}>
      {/* Bayangan kaki di garis lantai: diam pas loncat, jadi loncatannya kebaca. */}
      <div className="absolute" style={{ left: u(5), top: u(27), width: u(12), height: u(1), background: 'rgb(0 0 0 / 0.4)' }} />
      <div ref={hopRef} className="size-full">
        <PixelAvatar
          {...member.look}
          pose={actor.pose ?? member.look.pose}
          skinTone={member.skinTone}
          signatureColor={member.signatureColor}
          clip={still && actor.clip === 'walk' ? 'idle' : actor.clip}
          arms={actor.arms}
          lean={actor.lean}
          flip={flip}
          still={still}
          className="block size-full"
        />
      </div>
    </div>
  );
}
