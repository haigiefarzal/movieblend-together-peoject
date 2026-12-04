/**
 * Urutan reveal 12 detik (B3). Fungsi murni: fase di waktu t (ms sejak mulai). Dites di tests/unit/reveal.test.ts.
 *
 *   0.0  dim        letterbox masuk, lampu studio redup, proyektor nyala
 *   0.9  countdown  pita film hitung mundur 3-2-1
 *   3.9  enter      dua karakter jalan masuk dari kiri & kanan
 *   5.6  score      angka muter ala penghitung tiket
 *   8.0  tier       nama tier dicap (tierLabelKey)
 *   9.2  moment     momen berdua + efek + subtitle adegan
 *  12.0  done       tombol muncul, pose akhir diam
 */

export const PHASES = ['dim', 'countdown', 'enter', 'score', 'tier', 'moment', 'done'] as const;
export type RevealPhase = (typeof PHASES)[number];

/** Waktu mulai tiap fase (ms). */
export const PHASE_AT: Record<RevealPhase, number> = {
  dim: 0,
  countdown: 900,
  enter: 3900,
  score: 5600,
  tier: 8000,
  moment: 9200,
  done: 12000,
};

export const REVEAL_MS = PHASE_AT.done;
/** Satu angka hitung mundur = 1 detik. */
export const COUNT_MS = 1000;

export interface RevealState {
  phase: RevealPhase;
  /** 0..1 di dalam fase (done = 1). */
  progress: number;
  /** 3, 2, 1 selama countdown. */
  count: 3 | 2 | 1 | null;
}

export function revealAt(t: number): RevealState {
  if (!Number.isFinite(t) || t >= REVEAL_MS) return { phase: 'done', progress: 1, count: null };
  const now = Math.max(0, t);
  let phase: RevealPhase = 'dim';
  for (const p of PHASES) if (now >= PHASE_AT[p]) phase = p;
  const next = PHASES[PHASES.indexOf(phase) + 1] ?? 'done';
  const span = PHASE_AT[next] - PHASE_AT[phase];
  const progress = span > 0 ? (now - PHASE_AT[phase]) / span : 1;
  const count = phase === 'countdown' ? ((3 - Math.min(2, Math.floor((now - PHASE_AT.countdown) / COUNT_MS))) as 3 | 2 | 1) : null;
  return { phase, progress, count };
}

/** Udah lewat fase ini (atau lagi di sini)? Dipakai buat nampilin elemen yang tetap ada setelah muncul. */
export function reached(current: RevealPhase, phase: RevealPhase): boolean {
  return PHASES.indexOf(current) >= PHASES.indexOf(phase);
}

/** Titik waktu yang perlu dijadwalin (pergantian fase + angka countdown). */
export function revealEvents(): number[] {
  const times = new Set<number>(Object.values(PHASE_AT));
  for (let i = 1; i < 3; i++) times.add(PHASE_AT.countdown + i * COUNT_MS);
  return [...times].sort((a, b) => a - b);
}
