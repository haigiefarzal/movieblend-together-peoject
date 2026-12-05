import type { ArmPose } from '@/components/character/pixel/art';
import type { Clip } from '@/components/character/pixel/compose';
import type { MomentCell } from './moments';
import { PHASE_AT } from './timeline';

/**
 * Koreografi avatar pixel buat reveal (B3). Satu panggung = grid STAGE.w × STAGE.h sel; satu sel = satu sel avatar,
 * jadi semua gerakan pindah per kotak (rasa pixel, nggak blur). Fungsi & data murni, dites di tests/unit/reveal.test.ts.
 *
 * Posisi aktor = kolom kiri grid avatar (22 × 28) di panggung. Karakter B digambar dicermin, jadi lengan "dekat"-nya
 * ngadep ke A. Jarak dua karakter ditentuin `gap` (jumlah sel di antara badan): tangan salaman/tos nempel di gap 8,
 * gandengan & panco di gap 4, pelukan di gap 0 (lihat komentar ARMS di components/character/pixel/art.ts).
 *
 * Waktu = ms sejak fase `enter` mulai. Momen sendiri ditulis dari 0 lalu digeser ke fase `moment`.
 */

export const STAGE = { w: 72, h: 48, top: 18 } as const;
/** Baris lantai panggung (kaki avatar di baris 26 grid → STAGE.top + 26). */
export const FLOOR = STAGE.top + 27;
export const CENTER = STAGE.w / 2;

export interface Actor {
  x: number;
  clip: Clip;
  arms: ArmPose;
  /** Kepala miring ke partner, 0..2 sel. */
  lean?: number;
  /** Ganti pose loadout sementara (mis. `popcorn-hold`). */
  pose?: string;
  /** Loncat N kali mulai beat ini. */
  hop?: number;
}

export const FX_KINDS = [
  'spark',
  'stars',
  'kernels',
  'hearts',
  'heart',
  'notes',
  'dust',
  'sweat',
  'zap',
  'tumbleweed',
  'remote',
  'earbuds',
  'seats',
  'tickets',
  'litter',
] as const;
export type FxKind = (typeof FX_KINDS)[number];

export interface Fx {
  kind: FxKind;
  /** Titik tengah efek di panggung (sel). */
  x: number;
  y: number;
  /** Ujung lain (zap, lemparan popcorn). */
  x2?: number;
  /** Jumlah partikel / pengulangan. */
  n?: number;
  /** Efek yang tetap ada sampai pose akhir (ikut tampil di mode diam). Selain itu sekali main lalu hilang. */
  persist?: boolean;
  /** Efek persist yang sama di beat lain (biar pindah, bukan muncul ulang). */
  id?: string;
  /** Hapus efek persist ber-`id` ini (mis. remote dilepas). */
  gone?: boolean;
  /** Versi jatuh (remote dilepas), sekali main. */
  drop?: boolean;
}

export interface Beat {
  at: number;
  a: Actor;
  b: Actor;
  fx?: Fx[];
  /** Siapa yang digambar di depan kalau numpuk. Default A (lengan peluk A di atas bahu B). */
  front?: 'a' | 'b';
}

// ---------------------------------------------------------------------------------------------------------------
// Jarak

/** Posisi A & B buat jarak badan `gap` (genap), simetris di tengah panggung. */
export function marks(gap: number): { a: number; b: number } {
  const a = (40 - gap) / 2;
  return { a, b: a + gap + 11 };
}

export const GAP = { close: 0, near: 2, hold: 4, arm: 8, wind: 10, mid: 12, far: 24 } as const;
/** Di luar panggung (awal jalan masuk). */
export const OFFSTAGE = { a: -22, b: STAGE.w } as const;

/** Baris panggung buat baris grid avatar (dipakai nempatin efek). */
const row = (gridRow: number) => STAGE.top + gridRow;
const HEAD_TOP = row(3);
const EYES = row(8);
const EARS = row(9);
const CHEST = row(16);
const SHOULDER = row(14);
const PALMS = row(10.5);
const FEET = row(26);

const pose = (x: number, arms: ArmPose = 'down', extra: Partial<Actor> = {}): Actor => ({ x, clip: 'idle', arms, ...extra });
const walkTo = (x: number, arms: ArmPose = 'down', extra: Partial<Actor> = {}): Actor => ({ x, clip: 'walk', arms, ...extra });
const pair = (gap: number) => marks(gap);

const M = {
  close: pair(GAP.close),
  near: pair(GAP.near),
  hold: pair(GAP.hold),
  arm: pair(GAP.arm),
  wind: pair(GAP.wind),
  mid: pair(GAP.mid),
  far: pair(GAP.far),
};

/** Dua beat jalan: jalan ke titik, lalu diam di sana (pose `arms`). */
function approach(gap: keyof typeof M, arms: ArmPose, at = 0, settle = 320): Beat[] {
  const m = M[gap];
  return [
    { at, a: walkTo(m.a, arms), b: walkTo(m.b, arms) },
    { at: at + settle, a: pose(m.a, arms), b: pose(m.b, arms) },
  ];
}

/** Goyang kiri-kanan bareng (rebutan, panco). `fx` diulang tiap beat dengan x ikut geser. */
function tug(gap: keyof typeof M, arms: ArmPose, from: number, to: number, step: number, fx?: (dx: number) => Fx[]): Beat[] {
  const m = M[gap];
  const out: Beat[] = [];
  let i = 0;
  for (let at = from; at < to; at += step, i++) {
    const dx = i % 2 === 0 ? 1 : -1;
    out.push({ at, a: pose(m.a + dx, arms), b: pose(m.b + dx, arms), fx: fx?.(dx) });
  }
  out.push({ at: to, a: pose(m.a, arms), b: pose(m.b, arms), fx: fx?.(0) });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// 20 sel (docs/moments.md). Durasi momen: PHASE_AT.done - PHASE_AT.moment.

export const MOMENT_MS = PHASE_AT.done - PHASE_AT.moment;

const C = CENTER + 0.5; // titik sentuh: sel tengah panggung

const MOMENTS: Record<MomentCell, Beat[]> = {
  // Pelukan sambil loncat.
  'cinephile.bestie': [
    ...approach('close', 'hug'),
    { at: 520, a: pose(M.close.a, 'hug', { hop: 3 }), b: pose(M.close.b, 'hug', { hop: 3 }), fx: [{ kind: 'dust', x: C, y: FEET + 1, n: 3 }] },
    { at: 1500, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug'), fx: [{ kind: 'stars', x: C, y: HEAD_TOP, persist: true }] },
  ],
  // Pelukan + cium pipi (kartun), hujan sobekan tiket.
  'cinephile.partner': [
    ...approach('close', 'hug'),
    {
      at: 800,
      a: pose(M.close.a, 'hug'),
      b: pose(M.close.b, 'hug', { lean: 1 }),
      fx: [
        { kind: 'heart', x: C, y: HEAD_TOP - 3, persist: true },
        { kind: 'tickets', x: C, y: 0, n: 28 },
      ],
    },
    { at: 1350, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug', { lean: 1 }), fx: [{ kind: 'hearts', x: C, y: SHOULDER, n: 5 }] },
  ],
  // Hormat, lalu pelukan.
  'cinephile.rival': [
    { at: 0, a: pose(M.mid.a, 'salute'), b: pose(M.mid.b, 'salute') },
    { at: 900, a: walkTo(M.close.a), b: walkTo(M.close.b) },
    { at: 1180, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug'), fx: [{ kind: 'spark', x: C, y: SHOULDER - 2 }] },
    { at: 1400, a: pose(M.close.a, 'hug', { hop: 1 }), b: pose(M.close.b, 'hug', { hop: 1 }) },
    { at: 1800, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug'), fx: [{ kind: 'stars', x: C, y: HEAD_TOP, persist: true }] },
  ],
  // Pelukan + tepuk punggung.
  'cinephile.family': [
    ...approach('close', 'hug'),
    ...[600, 800, 1000, 1200, 1400].map((at, i): Beat => ({ at, a: pose(M.close.a, i % 2 === 0 ? 'pat' : 'hug'), b: pose(M.close.b, 'hug') })),
    { at: 1600, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug'), fx: [{ kind: 'hearts', x: C, y: SHOULDER - 2, n: 3 }] },
  ],

  // Tos tinggi + bagi popcorn.
  'popcorn-buddies.bestie': [
    { at: 0, a: walkTo(M.arm.a), b: walkTo(M.arm.b) },
    {
      at: 200,
      a: pose(M.arm.a, 'high', { hop: 1 }),
      b: pose(M.arm.b, 'high', { hop: 1 }),
      fx: [
        { kind: 'spark', x: C, y: PALMS - 2 },
        { kind: 'kernels', x: C, y: PALMS - 2, n: 9 },
      ],
    },
    { at: 1000, a: walkTo(M.close.a), b: walkTo(M.close.b) },
    {
      at: 1250,
      front: 'b', // tangan B masuk ke ember A
      a: pose(M.close.a, 'down', { pose: 'popcorn-hold' }),
      b: pose(M.close.b, 'reach'),
      fx: [{ kind: 'kernels', x: M.close.a + 11, y: row(14), n: 3 }],
    },
  ],
  // Gandengan masuk studio.
  'popcorn-buddies.partner': [
    ...approach('hold', 'hold'),
    { at: 340, a: walkTo(M.hold.a, 'hold'), b: walkTo(M.hold.b, 'hold'), fx: [{ kind: 'hearts', x: C, y: CHEST, n: 3 }] },
    { at: 1700, a: pose(M.hold.a, 'hold', { lean: 1 }), b: pose(M.hold.b, 'hold', { lean: 1 }), fx: [{ kind: 'heart', x: C, y: HEAD_TOP - 2, persist: true }] },
  ],
  // Tos kepalan (rival: kalem).
  'popcorn-buddies.rival': [
    { at: 0, a: pose(M.mid.a, 'fist'), b: pose(M.mid.b, 'fist') },
    { at: 450, a: pose(M.arm.a, 'fist'), b: pose(M.arm.b, 'fist'), fx: [{ kind: 'spark', x: C, y: CHEST - 0.5 }] },
    { at: 1400, a: pose(M.arm.a, 'fist'), b: pose(M.arm.b, 'fist') },
  ],
  // Rangkulan.
  'popcorn-buddies.family': [
    ...approach('close', 'down'),
    { at: 340, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'down') },
    { at: 750, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'down', { lean: 1 }), fx: [{ kind: 'hearts', x: C, y: SHOULDER - 2, n: 2 }] },
  ],

  // Tos kepalan (bestie: abis itu seneng).
  'movie-pals.bestie': [
    { at: 0, a: pose(M.mid.a, 'fist'), b: pose(M.mid.b, 'fist') },
    { at: 350, a: pose(M.arm.a, 'fist'), b: pose(M.arm.b, 'fist'), fx: [{ kind: 'spark', x: C, y: CHEST - 0.5 }] },
    { at: 650, a: pose(M.arm.a, 'cheer', { hop: 2 }), b: pose(M.arm.b, 'cheer', { hop: 2 }) },
    { at: 1400, a: pose(M.arm.a, 'fist'), b: pose(M.arm.b, 'fist'), fx: [{ kind: 'stars', x: C, y: HEAD_TOP, persist: true }] },
  ],
  // Senderan bahu di kursi bioskop.
  'movie-pals.partner': [
    // Kursi berderet tiap 13 sel, dua di tengah pas di bawah badan (gap 2 → jarak pusat badan 13).
    { at: 0, a: walkTo(M.near.a), b: walkTo(M.near.b), fx: [{ kind: 'seats', x: CENTER, y: FLOOR - 9, persist: true, id: 'seats' }] },
    { at: 360, a: { ...pose(M.near.a), clip: 'sit' }, b: { ...pose(M.near.b), clip: 'sit' } },
    { at: 900, a: { ...pose(M.near.a), clip: 'sit' }, b: { ...pose(M.near.b, 'down', { lean: 2 }), clip: 'sit' }, fx: [{ kind: 'hearts', x: C, y: row(12), n: 2 }] },
  ],
  // Salaman erat.
  'movie-pals.rival': [
    ...approach('arm', 'reach'),
    ...[420, 620, 820, 1020, 1220].map((at, i): Beat => ({ at, a: pose(M.arm.a, i % 2 === 0 ? 'shake' : 'reach'), b: pose(M.arm.b, i % 2 === 0 ? 'shake' : 'reach') })),
    { at: 1420, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach'), fx: [{ kind: 'spark', x: C, y: CHEST }] },
  ],
  // Salaman.
  'movie-pals.family': [
    ...approach('arm', 'reach'),
    { at: 520, a: pose(M.arm.a, 'shake'), b: pose(M.arm.b, 'shake') },
    { at: 760, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach') },
    { at: 1000, a: pose(M.arm.a, 'shake'), b: pose(M.arm.b, 'shake') },
    { at: 1240, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach') },
  ],

  // Salaman canggung, terus ketawa.
  'wrong-theater.bestie': [
    { at: 0, a: walkTo(M.arm.a, 'reach'), b: walkTo(M.arm.b, 'high') },
    { at: 300, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'high') },
    {
      at: 560,
      a: pose(M.arm.a, 'reach'),
      b: pose(M.arm.b, 'high'),
      fx: [
        { kind: 'sweat', x: M.arm.a + 16, y: HEAD_TOP + 1 },
        { kind: 'sweat', x: M.arm.b + 5, y: HEAD_TOP + 1 },
      ],
    },
    { at: 850, a: pose(M.arm.a, 'high'), b: pose(M.arm.b, 'reach') },
    { at: 1250, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach') },
    { at: 1450, a: pose(M.arm.a, 'shake'), b: pose(M.arm.b, 'shake') },
    { at: 1650, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach') },
    { at: 1900, a: pose(M.arm.a, 'cheer', { hop: 2 }), b: pose(M.arm.b, 'cheer', { hop: 2 }), fx: [{ kind: 'stars', x: C, y: HEAD_TOP, persist: true }] },
  ],
  // Bagi satu headphone.
  'wrong-theater.partner': [
    ...approach('near', 'down'),
    {
      at: 360,
      a: pose(M.near.a, 'down', { lean: 1 }),
      b: pose(M.near.b, 'down', { lean: 1 }),
      fx: [{ kind: 'earbuds', x: C, y: EARS + 3, persist: true, id: 'earbuds' }],
    },
    {
      at: 620,
      a: pose(M.near.a, 'down', { lean: 1 }),
      b: pose(M.near.b, 'down', { lean: 1 }),
      fx: [
        { kind: 'earbuds', x: C, y: EARS + 3, persist: true, id: 'earbuds' },
        { kind: 'notes', x: C, y: HEAD_TOP - 1, n: 4, persist: true },
      ],
    },
  ],
  // Adu panco.
  'wrong-theater.rival': [
    ...approach('hold', 'wrestle'),
    { at: 340, a: pose(M.hold.a, 'wrestle'), b: pose(M.hold.b, 'wrestle'), fx: [{ kind: 'spark', x: C, y: row(11) }] },
    ...tug('hold', 'wrestle', 520, 2000, 180),
    {
      at: 880,
      a: pose(M.hold.a + 1, 'wrestle'),
      b: pose(M.hold.b + 1, 'wrestle'),
      fx: [
        { kind: 'sweat', x: M.hold.a + 17, y: HEAD_TOP + 1 },
        { kind: 'sweat', x: M.hold.b + 4, y: HEAD_TOP + 1 },
      ],
    },
  ],
  // Salaman (sopan).
  'wrong-theater.family': [
    ...approach('arm', 'reach'),
    { at: 600, a: pose(M.arm.a, 'shake'), b: pose(M.arm.b, 'shake') },
    { at: 850, a: pose(M.arm.a, 'reach'), b: pose(M.arm.b, 'reach') },
  ],

  // Perang popcorn.
  'walkout.bestie': [
    { at: 0, a: walkTo(M.far.a), b: walkTo(M.far.b) },
    { at: 420, a: pose(M.far.a, 'throw'), b: pose(M.far.b) },
    { at: 620, a: pose(M.far.a, 'toss'), b: pose(M.far.b), fx: [{ kind: 'kernels', x: M.far.a + 20, y: row(13), x2: M.far.b + 8, n: 4 }] },
    { at: 880, a: pose(M.far.a), b: pose(M.far.b, 'throw') },
    { at: 1080, a: pose(M.far.a), b: pose(M.far.b, 'toss'), fx: [{ kind: 'kernels', x: M.far.b + 1, y: row(13), x2: M.far.a + 13, n: 4 }] },
    { at: 1280, a: pose(M.far.a, 'throw'), b: pose(M.far.b, 'throw') },
    {
      at: 1460,
      a: pose(M.far.a, 'toss'),
      b: pose(M.far.b, 'toss'),
      fx: [
        { kind: 'kernels', x: M.far.a + 20, y: row(13), x2: M.far.b + 8, n: 5 },
        { kind: 'kernels', x: M.far.b + 1, y: row(13), x2: M.far.a + 13, n: 5 },
      ],
    },
    {
      at: 1900,
      a: pose(M.far.a, 'cheer', { hop: 2 }),
      b: pose(M.far.b, 'cheer', { hop: 2 }),
      // Popcorn berserakan di lantai: pose akhir (kartu, reduced motion) tetap kebaca "abis perang popcorn".
      fx: [{ kind: 'litter', x: CENTER, y: FEET - 0.5, n: 9, persist: true }],
    },
  ],
  // Rebutan remote, terus pelukan.
  'walkout.partner': [
    ...approach('arm', 'fist', 0, 300).map((b, i) => (i === 1 ? { ...b, fx: [remote(0)] } : b)),
    ...tug('arm', 'fist', 420, 1200, 150, (dx) => [remote(dx)]),
    { at: 700, a: pose(M.arm.a - 1, 'fist'), b: pose(M.arm.b - 1, 'fist'), fx: [remote(-1), { kind: 'sweat', x: M.arm.a + 15, y: HEAD_TOP + 1 }] },
    {
      at: 1250,
      a: pose(M.arm.a),
      b: pose(M.arm.b),
      fx: [
        { ...remote(0), gone: true },
        { kind: 'remote', x: C, y: CHEST - 0.5, drop: true },
      ],
    },
    { at: 1400, a: walkTo(M.close.a), b: walkTo(M.close.b) },
    { at: 1650, a: pose(M.close.a, 'hug'), b: pose(M.close.b, 'hug'), fx: [{ kind: 'heart', x: C, y: HEAD_TOP - 3, persist: true }] },
  ],
  // Duel tatapan ala western.
  'walkout.rival': [
    { at: 0, a: walkTo(M.far.a), b: walkTo(M.far.b) },
    { at: 420, a: pose(M.far.a), b: pose(M.far.b) },
    { at: 650, a: pose(M.far.a), b: pose(M.far.b), fx: [{ kind: 'zap', x: M.far.a + 15, x2: M.far.b + 6, y: EYES, persist: true, id: 'zap' }] },
    { at: 950, a: pose(M.far.a), b: pose(M.far.b), fx: [
      { kind: 'zap', x: M.far.a + 15, x2: M.far.b + 6, y: EYES, persist: true, id: 'zap' },
      { kind: 'tumbleweed', x: -4, x2: STAGE.w + 4, y: FEET - 3 },
    ] },
  ],
  // Rebutan remote.
  'walkout.family': [
    ...approach('arm', 'fist', 0, 300).map((b, i) => (i === 1 ? { ...b, fx: [remote(0)] } : b)),
    ...tug('arm', 'fist', 420, 2200, 160, (dx) => [remote(dx)]),
    { at: 900, a: pose(M.arm.a + 1, 'fist'), b: pose(M.arm.b + 1, 'fist'), fx: [
      remote(1),
      { kind: 'sweat', x: M.arm.a + 15, y: HEAD_TOP + 1 },
      { kind: 'sweat', x: M.arm.b + 6, y: HEAD_TOP + 1 },
    ] },
  ],
};

function remote(dx: number): Fx {
  return { kind: 'remote', x: C + dx, y: CHEST - 0.5, persist: true, id: 'remote' };
}

/** Beat diurut ulang (beberapa sel nyisipin beat di tengah). */
export function momentBeats(cell: MomentCell): Beat[] {
  return [...MOMENTS[cell]].sort((x, y) => x.at - y.at);
}

/** Jalan masuk + reaksi pas tier dicap. Waktu sejak fase `enter`. */
export function entranceBeats(): Beat[] {
  const tierAt = PHASE_AT.tier - PHASE_AT.enter;
  return [
    { at: 0, a: walkTo(OFFSTAGE.a), b: walkTo(OFFSTAGE.b) },
    { at: 40, a: walkTo(M.mid.a), b: walkTo(M.mid.b) },
    { at: 1560, a: pose(M.mid.a), b: pose(M.mid.b) },
    { at: tierAt + 120, a: pose(M.mid.a, 'down', { hop: 1 }), b: pose(M.mid.b, 'down', { hop: 1 }) },
  ];
}

/** Skrip panggung lengkap (waktu sejak fase `enter`). */
export function stageScript(cell: MomentCell): Beat[] {
  const offset = PHASE_AT.moment - PHASE_AT.enter;
  return [...entranceBeats(), ...momentBeats(cell).map((b) => ({ ...b, at: b.at + offset }))];
}

/** Pose akhir (mode diam / prefers-reduced-motion / kartu): beat terakhir + semua efek persist yang masih jalan. */
export function finalBeat(cell: MomentCell): Beat {
  const beats = momentBeats(cell);
  const last = beats[beats.length - 1]!;
  return { ...last, at: 0, fx: activeFx(beats, Infinity).filter((f) => f.persist) };
}

/**
 * Efek yang tampil di waktu t: efek persist dari beat terakhir yang nyebut `id`-nya (atau sekali tampil tanpa id),
 * plus efek sekali-main dari beat yang lagi jalan. Tickets & sejenisnya diatur komponen (animasi CSS sekali).
 */
export function activeFx(beats: readonly Beat[], t: number): Fx[] {
  const byId = new Map<string, Fx>();
  const loose: Fx[] = [];
  let current: Beat | undefined;
  for (const b of beats) {
    if (b.at > t) break;
    current = b;
    for (const f of b.fx ?? []) {
      if (!f.persist) continue;
      if (f.id && f.gone) byId.delete(f.id);
      else if (f.id) byId.set(f.id, f);
      else loose.push(f);
    }
  }
  const oneShot = (current?.fx ?? []).filter((f) => !f.persist);
  return [...loose, ...byId.values(), ...oneShot];
}

/** Durasi pindah antar beat: 1 sel ≈ 42 ms (langkah jalan), nggak lebih lama dari jeda ke beat berikutnya. */
export function moveMs(from: number, to: number, budget: number): number {
  const cells = Math.abs(to - from);
  if (cells === 0) return 0;
  return Math.max(40, Math.min(cells * 42, budget));
}

/** Waktu (ms sejak fase `enter`) efek `kind` muncul di skrip sel ini. Dipakai Reveal buat efek layar penuh (hujan tiket). */
export function fxTimes(cell: MomentCell, kind: FxKind): number[] {
  return stageScript(cell)
    .filter((b) => b.fx?.some((f) => f.kind === kind))
    .map((b) => b.at);
}

/** Efek sekali-main per beat (bukan persist), lengkap dengan beat asalnya. Lama tampil diatur FX_MS. */
export const FX_MS: Record<FxKind, number> = {
  spark: 560,
  stars: 0,
  kernels: 1100,
  hearts: 2000,
  heart: 0,
  notes: 0,
  dust: 900,
  sweat: 800,
  zap: 0,
  tumbleweed: 2000,
  remote: 4000, // versi jatuh: tetap tergeletak di lantai sampai momen selesai
  earbuds: 0,
  seats: 0,
  tickets: 0, // digambar Reveal di luar panggung
  litter: 0,
};

export interface LiveFx {
  key: string;
  fx: Fx;
}

/**
 * Efek yang dipasang di beat ke-`idx`: persist (pakai id / posisi sebagai key biar nggak dipasang ulang) + efek
 * sekali-main dari beat ini dan beat sebelumnya yang animasinya belum selesai (key tetap → nggak ke-restart).
 */
export function liveFx(beats: readonly Beat[], idx: number): LiveFx[] {
  const current = beats[idx];
  if (!current) return [];
  const persist = activeFx(beats.slice(0, idx + 1), current.at)
    .filter((f) => f.persist)
    .map((fx) => ({ key: fx.id ?? `p-${fx.kind}-${fx.x}-${fx.y}`, fx }));
  const shots: LiveFx[] = [];
  beats.slice(0, idx + 1).forEach((b, j) => {
    (b.fx ?? []).forEach((fx, i) => {
      if (fx.persist || fx.kind === 'tickets') return;
      if (b.at + FX_MS[fx.kind] > current.at || j === idx) shots.push({ key: `o-${j}-${i}`, fx });
    });
  });
  return [...persist, ...shots];
}
