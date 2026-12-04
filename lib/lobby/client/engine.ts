import type { Clip } from '@/components/character/pixel/compose';
import type { Facing } from './iso';
import { findPath, nearestWalkable } from './pathfind';
import {
  advance,
  avatarAt,
  clipFor,
  EMOTE_MS,
  retarget,
  sanitizeEmote,
  sanitizePosition,
  type AvatarState,
  type Emote,
  type PositionPayload,
} from './presence';
import { roomMap, spawnPoint, walkable, type RoomMap } from './rooms';
import type { RosterEntry } from './types';

/**
 * Dunia satu ruang Lobi (B7, Orang B tiruan/haigie). Tanpa DOM, jadi bisa dites. Aturan kontrak A7 dijaga di sini:
 * - Yang digambar cuma anggota roster server **yang juga hadir di presence** (atau diri sendiri). Presence dari userId di
 *   luar roster = minta roster baru (sekali: kalau roster berikutnya tetap nggak bawa dia, id itu didiemin
 *   `GHOST_MS`), nggak pernah dibikinin avatar. Broadcast posisi nggak pernah bikin ambil roster (pengirimnya bebas nulis
 *   `userId` apa aja), jadi satu orang iseng nggak bisa bikin semua client nembak API terus-terusan.
 * - Payload posisi cuma dibaca x/y/facing (dijepit ke peta), emote cuma dari daftar resmi, teks payload nggak dipakai.
 */
/** Seed titik muncul dari userId (tiap orang muncul di tempat beda, tapi stabil). */
export const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Berapa lama userId yang nggak ada di roster terbaru didiemin (nggak bikin ambil roster lagi). */
export const GHOST_MS = 60_000;

export class LobbyWorld {
  readonly map: RoomMap;
  readonly self: string;
  readonly members = new Map<string, RosterEntry>();
  readonly avatars = new Map<string, AvatarState>();
  /** userId yang lagi hadir di presence (selain diri sendiri). */
  private present = new Set<string>();
  /** Posisi terakhir dari jaringan buat yang belum ada di roster (dipakai begitu roster nyusul). */
  private waiting = new Map<string, PositionPayload>();
  /** userId hadir yang nggak ada di roster terakhir → waktu (ms) sampai boleh bikin ambil roster lagi. */
  private ghosts = new Map<string, number>();
  /** Naik tiap ada perubahan yang kelihatan (renderer pakai ini buat tahu kapan gambar ulang). */
  version = 0;
  /** Naik cuma kalau siapa-yang-kelihatan berubah (daftar "Orang di sini"). */
  membersVersion = 0;
  private listeners = new Set<() => void>();
  private lastMembers = '';

  constructor(roomId: string, self: string, seed = 0) {
    this.map = roomMap(roomId);
    this.self = self;
    const p = spawnPoint(this.map, seed);
    this.avatars.set(self, avatarAt(self, p.x, p.y));
  }

  get selfAvatar(): AvatarState {
    return this.avatars.get(this.self)!;
  }

  private bump() {
    this.version++;
    const ids = [...this.avatars.keys()].filter((id) => this.members.has(id)).sort().join(',');
    if (ids !== this.lastMembers) {
      this.lastMembers = ids;
      this.membersVersion++;
    }
    for (const fn of this.listeners) fn();
  }

  /** Dikabarin tiap ada perubahan (renderer bangunin loop, React baca `membersVersion`). */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Roster baru dari server. Balik `true` kalau ada yang berubah. */
  setRoster(entries: readonly RosterEntry[], now = Date.now()): boolean {
    this.members.clear();
    for (const e of entries) this.members.set(e.userId, e);
    for (const [id, until] of this.ghosts) if (until <= now || this.members.has(id)) this.ghosts.delete(id);
    // Hadir tapi tetap nggak ada di roster yang baru diambil: bukan anggota instance ini, jangan dicari terus.
    for (const id of this.present) if (!this.members.has(id) && !this.ghosts.has(id)) this.ghosts.set(id, now + GHOST_MS);
    let changed = false;
    for (const id of [...this.avatars.keys()]) {
      if (id !== this.self && (!this.members.has(id) || !this.present.has(id))) {
        this.avatars.delete(id);
        changed = true;
      }
    }
    for (const id of this.present) changed = this.place(id) || changed;
    if (changed) this.bump();
    return changed;
  }

  /** Bikin avatar buat anggota roster yang hadir + punya posisi. */
  private place(id: string): boolean {
    if (id === this.self || this.avatars.has(id) || !this.members.has(id)) return false;
    const p = this.waiting.get(id);
    if (!p) return false;
    this.waiting.delete(id);
    this.avatars.set(id, avatarAt(id, p.x, p.y, p.facing));
    return true;
  }

  /**
   * Presence sync (userId → payload mentah). Balik `true` kalau ada userId yang belum dikenal roster (pemanggil ambil
   * roster lagi, dibatasi).
   */
  syncPresence(present: ReadonlyMap<string, unknown>, now = Date.now()): boolean {
    let unknown = false;
    const next = new Set<string>();
    for (const [id, raw] of present) {
      if (id === this.self) continue;
      next.add(id);
      const p = sanitizePosition(raw, this.map);
      if (!this.members.has(id)) {
        if (!((this.ghosts.get(id) ?? 0) > now)) unknown = true;
        if (p && this.waiting.size < 64) this.waiting.set(id, p);
        continue;
      }
      const a = this.avatars.get(id);
      if (!a) {
        if (p) this.waiting.set(id, p);
      } else if (p && !a.path.length && Math.hypot(a.x - p.x, a.y - p.y) > 0.01) {
        // Posisi diam dari presence (orang lain udah sampai): susul.
        this.avatars.set(id, retarget(a, p, this.map));
      }
    }
    this.present = next;
    for (const id of [...this.avatars.keys()]) if (id !== this.self && !next.has(id)) this.avatars.delete(id);
    for (const id of [...this.waiting.keys()]) if (!next.has(id)) this.waiting.delete(id);
    for (const id of next) this.place(id);
    this.bump();
    return unknown;
  }

  /**
   * Broadcast posisi dari orang lain. Balik `true` kalau ada avatar yang gerak. `userId` di payload ditulis client
   * pengirim (nggak bisa dicek), jadi id yang belum dikenal cuma disimpen posisinya: nggak pernah bikin ambil roster.
   */
  applyMove(raw: unknown): boolean {
    if (!raw || typeof raw !== 'object') return false;
    const id = (raw as { userId?: unknown }).userId;
    if (typeof id !== 'string' || id === this.self) return false;
    const p = sanitizePosition(raw, this.map);
    if (!p) return false;
    if (!this.members.has(id) || !this.present.has(id)) {
      // Belum ada di roster / presence: simpan posisinya, gambar nanti kalau server bilang dia emang di sini.
      if ((this.members.has(id) || this.present.has(id)) && this.waiting.size < 64) this.waiting.set(id, p);
      return false;
    }
    const a = this.avatars.get(id);
    this.avatars.set(id, a ? retarget(a, p, this.map) : avatarAt(id, p.x, p.y, p.facing));
    this.bump();
    return true;
  }

  /** Event `emote` dari server (sysTopic). */
  applyEmote(raw: unknown, now: number): { userId: string; emote: Emote } | null {
    const e = sanitizeEmote(raw);
    if (!e) return null;
    const a = this.avatars.get(e.userId);
    if (!a) return null;
    this.avatars.set(e.userId, { ...a, emote: { kind: e.emote, until: now + EMOTE_MS } });
    this.bump();
    return { userId: e.userId, emote: e.emote };
  }

  /** Jalanin avatar sendiri ke tile (x, y). Halangan = tile terdekat yang bisa diinjek. Balik tujuan akhir, atau null. */
  walkTo(x: number, y: number): PositionPayload | null {
    const near = walkable(this.map, x, y) ? { x: Math.floor(x), y: Math.floor(y) } : nearestWalkable(this.map, x, y);
    if (!near) return null;
    const me = this.selfAvatar;
    const target = { x: near.x + 0.5, y: near.y + 0.5 };
    const path = findPath(this.map, me, target);
    if (!path.length) return null;
    this.avatars.set(this.self, { ...me, path, emote: null });
    this.bump();
    const last = path[path.length - 1]!;
    const prev = path.length > 1 ? path[path.length - 2]! : me;
    return { x: last.x, y: last.y, facing: facingAlong(prev, last, me.facing) };
  }

  /** Langkah satu tile ke arah layar (keyboard): atas/bawah/kiri/kanan di layar iso. */
  step(dir: 'up' | 'down' | 'left' | 'right'): PositionPayload | null {
    const me = this.selfAvatar;
    const from = me.path.length ? me.path[me.path.length - 1]! : me;
    const [dx, dy] = STEPS[dir];
    // Diagonal grid = lurus di layar. Kalau diagonalnya ketutup, coba satu sumbu.
    for (const [sx, sy] of [[dx, dy], [dx, 0], [0, dy]] as const) {
      const x = Math.floor(from.x) + sx + 0.5;
      const y = Math.floor(from.y) + sy + 0.5;
      if (walkable(this.map, x, y)) return this.walkTo(x, y);
    }
    return null;
  }

  /** Emote diri sendiri muncul langsung (server juga ngirim balik; yang kedua cuma memperpanjang). */
  emoteSelf(kind: Emote, now: number) {
    const me = this.selfAvatar;
    this.avatars.set(this.self, { ...me, emote: { kind, until: now + EMOTE_MS } });
    this.bump();
  }

  /**
   * Maju `dt` detik. Balik `arrived` = posisi diam baru diri sendiri (buat presence.track), `busy` = masih ada yang
   * gerak / emote aktif (renderer lanjut animasi).
   */
  tick(dt: number, now: number, instant = false): { arrived: PositionPayload | null; busy: boolean } {
    let busy = false;
    let arrived: PositionPayload | null = null;
    for (const [id, a] of this.avatars) {
      let next = a.path.length ? advance(a, dt, this.map, instant) : a;
      if (next.emote && next.emote.until <= now) next = { ...next, emote: null };
      if (next !== a) {
        this.avatars.set(id, next);
        this.bump();
        if (id === this.self && a.path.length && !next.path.length) arrived = { x: next.x, y: next.y, facing: next.facing };
      }
      if (next.path.length || next.emote) busy = true;
    }
    return { arrived, busy };
  }

  clipOf(a: AvatarState, now: number): Clip {
    return clipFor(a, this.map, now);
  }

  /** Avatar urut dari belakang ke depan (buat digambar). */
  sorted(): AvatarState[] {
    return [...this.avatars.values()].sort((a, b) => a.x + a.y - (b.x + b.y) || (a.userId < b.userId ? -1 : 1));
  }

  /** Anggota yang kelihatan (buat daftar "Orang di sini"), diri sendiri duluan. */
  visibleMembers(): RosterEntry[] {
    const out: RosterEntry[] = [];
    const me = this.members.get(this.self);
    if (me) out.push(me);
    for (const id of this.avatars.keys()) {
      const m = this.members.get(id);
      if (m && id !== this.self) out.push(m);
    }
    return out;
  }
}

const STEPS: Record<'up' | 'down' | 'left' | 'right', readonly [number, number]> = { up: [-1, -1], down: [1, 1], left: [-1, 1], right: [1, -1] };

function facingAlong(prev: { x: number; y: number }, last: { x: number; y: number }, fallback: Facing): Facing {
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'e' : 'w';
  return dy > 0 ? 's' : 'n';
}
