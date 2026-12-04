import { clamp, facingOf, type Facing } from './iso';
import { findPath } from './pathfind';
import { onSeat, walkable, type RoomMap } from './rooms';

/**
 * Posisi avatar di Lobi (B7). Payload dari client lain NGGAK dipercaya (kontrak A7, docs/security.md): cuma `x`, `y`
 * (angka, dijepit ke peta) dan `facing` (n/e/s/w) yang dibaca, field lain dibuang, teks dari payload nggak pernah dirender,
 * dan avatar cuma digambar buat `userId` yang ada di roster server.
 */

export const EMOTES = ['wave', 'high-five', 'popcorn', 'sit'] as const;
export type Emote = (typeof EMOTES)[number];
const FACINGS: readonly Facing[] = ['n', 'e', 's', 'w'];

/** Kecepatan jalan (tile/detik) dan batas "loncat" (lebih jauh dari ini = langsung pindah, bukan jalan). */
export const WALK_SPEED = 3.2;
const SNAP_DISTANCE = 6;
/** Lama gelembung emote (ms). */
export const EMOTE_MS = 2600;

export interface PositionPayload {
  x: number;
  y: number;
  facing: Facing;
}

/** Bersihin payload posisi dari jaringan. null = buang. */
export function sanitizePosition(raw: unknown, map: RoomMap): PositionPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const { x, y, facing } = raw as Record<string, unknown>;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const f = typeof facing === 'string' && (FACINGS as readonly string[]).includes(facing) ? (facing as Facing) : 's';
  return { x: clamp(round2(x), 0.5, map.cols - 0.5), y: clamp(round2(y), 0.5, map.rows - 0.5), facing: f };
}

/** Event emote dari server (`sysTopic`). Server yang ngirim, tapi tetap dicek bentuknya. */
export function sanitizeEmote(raw: unknown): { userId: string; emote: Emote; at: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const { userId, emote, at } = raw as Record<string, unknown>;
  if (typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) return null;
  if (typeof emote !== 'string' || !(EMOTES as readonly string[]).includes(emote)) return null;
  const t = typeof at === 'string' ? Date.parse(at) : typeof at === 'number' ? at : NaN;
  return { userId, emote: emote as Emote, at: Number.isFinite(t) ? t : Date.now() };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

export interface AvatarState {
  userId: string;
  /** Posisi yang lagi digambar. */
  x: number;
  y: number;
  /** Titik tujuan sekarang + sisa jalur (avatar sendiri) atau target dari jaringan (orang lain). */
  path: { x: number; y: number }[];
  facing: Facing;
  moving: boolean;
  emote: { kind: Emote; until: number } | null;
}

export function avatarAt(userId: string, x: number, y: number, facing: Facing = 's'): AvatarState {
  return { userId, x, y, path: [], facing, moving: false, emote: null };
}

/** Jalur lebih panjang dari ini (langkah tile) = loncat aja, nggak usah dianimasiin. */
const MAX_WALK_STEPS = 30;

/**
 * Target baru dari jaringan buat avatar orang lain. Ada peta → jalan lewat A* (nggak nembus meja/kursi); tujuan nggak
 * kejangkau / kejauhan → loncat. Tanpa peta: dekat = jalan lurus, jauh = loncat.
 */
export function retarget(a: AvatarState, p: PositionPayload, map?: RoomMap): AvatarState {
  const d = Math.hypot(p.x - a.x, p.y - a.y);
  if (d < 0.01) return { ...a, path: [], moving: false, facing: p.facing };
  const snap = { ...a, x: p.x, y: p.y, path: [], facing: p.facing, moving: false };
  if (!map) return d > SNAP_DISTANCE ? snap : { ...a, path: [{ x: p.x, y: p.y }] };
  const path = findPath(map, a, p);
  if (!path.length || path.length > MAX_WALK_STEPS) return snap;
  return { ...a, path };
}

/**
 * Maju `dt` detik sepanjang jalur. Fungsi murni (dites); `instant` = reduced motion (langsung sampai, tanpa animasi jalan).
 * Avatar yang nggak bergerak & nggak lagi emote = nggak perlu digambar ulang (dicek pemanggil lewat `moving`).
 */
export function advance(a: AvatarState, dt: number, map: RoomMap, instant = false): AvatarState {
  if (!a.path.length) return a.moving ? { ...a, moving: false } : a;
  if (instant) {
    const last = a.path[a.path.length - 1]!;
    const prev = a.path.length > 1 ? a.path[a.path.length - 2]! : a;
    return { ...a, x: last.x, y: last.y, path: [], moving: false, facing: facingOf(last.x - prev.x, last.y - prev.y, a.facing) };
  }
  let { x, y, facing } = a;
  let budget = WALK_SPEED * dt;
  const path = [...a.path];
  while (budget > 0 && path.length) {
    const next = path[0]!;
    const dx = next.x - x;
    const dy = next.y - y;
    const d = Math.hypot(dx, dy);
    facing = facingOf(dx, dy, facing);
    if (d <= budget) {
      x = next.x;
      y = next.y;
      budget -= d;
      path.shift();
    } else {
      x += (dx / d) * budget;
      y += (dy / d) * budget;
      budget = 0;
    }
  }
  // Jaga-jaga: jangan pernah berhenti di dalam halangan (payload aneh / peta ganti).
  if (!path.length && !walkable(map, x, y)) return { ...a, path: [], moving: false };
  return { ...a, x, y, path, facing, moving: path.length > 0 };
}

/** Klip avatar pixel buat state ini. */
export function clipFor(a: AvatarState, map: RoomMap, now: number): 'idle' | 'walk' | 'sit' | 'wave' {
  if (a.moving) return 'walk';
  if (a.emote && a.emote.until > now) {
    if (a.emote.kind === 'wave' || a.emote.kind === 'high-five') return 'wave';
    if (a.emote.kind === 'sit') return 'sit';
  }
  return onSeat(map, a.x, a.y) ? 'sit' : 'idle';
}

/** Throttle kirim posisi (kontrak A7: 100 ms). */
export const POSITION_THROTTLE_MS = 100;
