import type { CSSProperties } from 'react';
import { cx } from '@/components/ui/cx';

/** Putaran penuh per kolom (kanan ke kiri): satuan muter paling banyak, kayak penghitung tiket. */
const CYCLES = [3, 2, 1] as const;
const ROLL_MS = 2000;
const STAGGER_MS = 140;

/** Isi pita digit satu kolom: N putaran 0–9, lalu 0 sampai digit tujuan. */
export function digitStrip(digit: number, cycles: number): number[] {
  return [...Array.from({ length: cycles * 10 }, (_, k) => k % 10), ...Array.from({ length: digit + 1 }, (_, k) => k)];
}

/**
 * Angka skor muter (B3). Font momen Unbounded 900 (sama dengan kartu share), gradasi A → B dibagi per kolom, bayangan
 * tinta di belakang. `value` udah dibulatkan (normalizeScore). Dekoratif: angkanya dibacain lewat teks sr-only di dialog.
 */
export function Odometer({ value, run, still, className }: { value: number; run: boolean; still: boolean; className?: string }) {
  const digits = String(value).split('').map(Number);
  const n = digits.length;

  return (
    <span className={cx('inline-flex items-start font-moment font-black tabular-nums leading-none', className)} aria-hidden>
      {digits.map((d, i) => {
        const fromRight = n - 1 - i;
        const strip = digitStrip(d, CYCLES[fromRight] ?? 1);
        const target = still || run ? strip.length - 1 : 0;
        const move: CSSProperties = {
          transform: `translateY(-${target}em)`,
          transition: still ? undefined : `transform ${ROLL_MS - fromRight * STAGGER_MS}ms cubic-bezier(0.12, 0.8, 0.2, 1) ${i * STAGGER_MS}ms`,
        };
        const gradient: CSSProperties = {
          backgroundImage: 'var(--mb-blend)',
          backgroundSize: `${n * 100}% 100%`,
          backgroundPosition: `${n > 1 ? (i / (n - 1)) * 100 : 0}% 0`,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
        };
        return (
          <span key={i} className="relative block h-[1em] overflow-hidden pr-[0.04em]">
            <span className="absolute left-[0.05em] top-[0.05em] block text-ink" style={move}>
              {strip.map((k, j) => (
                <span key={j} className="block h-[1em]">
                  {k}
                </span>
              ))}
            </span>
            <span className="relative block" style={{ ...move, ...gradient }}>
              {strip.map((k, j) => (
                <span key={j} className="block h-[1em]">
                  {k}
                </span>
              ))}
            </span>
          </span>
        );
      })}
      <span className="ml-[0.06em] mt-[0.08em] text-[0.34em] text-ivory [text-shadow:0.08em_0.08em_0_var(--mb-ink)]">%</span>
    </span>
  );
}
