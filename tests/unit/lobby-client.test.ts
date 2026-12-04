import { describe, expect, it } from 'vitest';
import { depth, facingOf, flipped, toScreen, toTile, viewFor, TILE_H, TILE_W } from '@/lib/lobby/client/iso';
import { findPath, nearestWalkable } from '@/lib/lobby/client/pathfind';
import { advance, avatarAt, clipFor, retarget, sanitizeEmote, sanitizePosition, WALK_SPEED } from '@/lib/lobby/client/presence';
import { onSeat, roomMap, ROOM_THEMES, spawnPoint, tileAt, walkable } from '@/lib/lobby/client/rooms';

/** Lobi tampilan (B7, Orang B tiruan/haigie): matematika iso, peta, A*, payload jaringan yang nggak dipercaya. */

describe('Lobi: isometrik', () => {
  const view = { originX: 200, originY: 80 };

  it('tile → layar → tile balik ke titik yang sama', () => {
    for (const p of [{ x: 0, y: 0 }, { x: 3.5, y: 7.25 }, { x: 13.9, y: 0.1 }, { x: 6, y: 11 }]) {
      const back = toTile(toScreen(p, view), view);
      expect(back.x).toBeCloseTo(p.x, 9);
      expect(back.y).toBeCloseTo(p.y, 9);
    }
  });

  it('proyeksi 2:1 (x ke kanan bawah, y ke kiri bawah)', () => {
    expect(toScreen({ x: 1, y: 0 }, view)).toEqual({ x: 200 + TILE_W / 2, y: 80 + TILE_H / 2 });
    expect(toScreen({ x: 0, y: 1 }, view)).toEqual({ x: 200 - TILE_W / 2, y: 80 + TILE_H / 2 });
  });

  it('kanvas muat seluruh peta', () => {
    const { width, height, view: v } = viewFor(14, 12, 60);
    for (const p of [{ x: 0, y: 0 }, { x: 14, y: 0 }, { x: 0, y: 12 }, { x: 14, y: 12 }]) {
      const s = toScreen(p, v);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(width);
      expect(s.y).toBeGreaterThanOrEqual(60);
      expect(s.y).toBeLessThanOrEqual(height);
    }
  });

  it('arah hadap + balik kiri/kanan', () => {
    expect(facingOf(1, 0)).toBe('e');
    expect(facingOf(-1, 0.2)).toBe('w');
    expect(facingOf(0.1, 1)).toBe('s');
    expect(facingOf(0, -1)).toBe('n');
    expect(facingOf(0, 0, 'w')).toBe('w');
    expect([flipped('e'), flipped('n'), flipped('w'), flipped('s')]).toEqual([false, false, true, true]);
    expect(depth({ x: 2, y: 3 })).toBeGreaterThan(depth({ x: 1, y: 3 }));
  });
});

describe('Lobi: peta ruang', () => {
  it.each(ROOM_THEMES)('%s: kotak rapi, spawn di lantai, semua lantai nyambung', (theme) => {
    const map = roomMap(theme);
    expect(map.tiles.every((r) => r.length === map.cols)).toBe(true);
    expect(tileAt(map, map.spawn.x, map.spawn.y)).toBe('floor');
    // Semua tile bisa-lewat kejangkau dari spawn (nggak ada pulau kekunci).
    const seen = new Set<string>();
    const queue = [[map.spawn.x, map.spawn.y]];
    while (queue.length) {
      const [x, y] = queue.pop()!;
      const k = `${x},${y}`;
      if (seen.has(k) || !walkable(map, x!, y!)) continue;
      seen.add(k);
      queue.push([x! + 1, y!], [x! - 1, y!], [x!, y! + 1], [x!, y! - 1]);
    }
    let total = 0;
    for (let y = 0; y < map.rows; y++) for (let x = 0; x < map.cols; x++) if (walkable(map, x, y)) total++;
    expect(seen.size).toBe(total);
  });

  it('ruang nggak dikenal pakai peta lobi utama', () => {
    expect(roomMap('studio-baru').theme).toBe('main');
    expect(roomMap('horror').theme).toBe('horror');
  });

  it('titik muncul selalu di lantai, beda seed = beda tempat', () => {
    const map = roomMap('main');
    const spots = new Set<string>();
    for (let s = 0; s < 12; s++) {
      const p = spawnPoint(map, s);
      expect(tileAt(map, p.x, p.y)).toBe('floor');
      spots.add(`${p.x},${p.y}`);
    }
    expect(spots.size).toBeGreaterThan(3);
  });

  it('duduk cuma di tengah kursi', () => {
    const map = roomMap('trailer');
    expect(tileAt(map, 1, 2)).toBe('seat');
    expect(onSeat(map, 1.5, 2.5)).toBe(true);
    expect(onSeat(map, 1.1, 2.5)).toBe(false);
    expect(onSeat(map, 0.5, 2.5)).toBe(false);
  });
});

describe('Lobi: A*', () => {
  const map = roomMap('trailer');

  it('jalur nyampe tujuan, tiap langkah bertetangga dan bisa dilewati', () => {
    const path = findPath(map, { x: 0.5, y: 0.5 }, { x: 12.5, y: 10.5 });
    expect(path.at(-1)).toEqual({ x: 12.5, y: 10.5 });
    let prev = { x: 0.5, y: 0.5 };
    for (const p of path) {
      expect(Math.max(Math.abs(p.x - prev.x), Math.abs(p.y - prev.y))).toBe(1);
      expect(walkable(map, p.x, p.y)).toBe(true);
      prev = p;
    }
  });

  it('nggak motong pojok halangan', () => {
    const path = findPath(map, { x: 0.5, y: 1.5 }, { x: 1.5, y: 3.5 });
    let prev = { x: 0.5, y: 1.5 };
    for (const p of path) {
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      if (dx && dy) {
        expect(walkable(map, prev.x + dx, prev.y)).toBe(true);
        expect(walkable(map, prev.x, prev.y + dy)).toBe(true);
      }
      prev = p;
    }
  });

  it('ngetap halangan = jalan ke tile terdekat yang bisa diinjek', () => {
    const lobby = roomMap('main');
    expect(walkable(lobby, 2, 0)).toBe(false);
    const near = nearestWalkable(lobby, 2.5, 0.5)!;
    expect(walkable(lobby, near.x, near.y)).toBe(true);
    expect(findPath(lobby, { x: 7.5, y: 8.5 }, { x: 2.5, y: 0.5 }).at(-1)).toEqual({ x: near.x + 0.5, y: near.y + 0.5 });
  });

  it('jalur terpendek (biaya octile)', () => {
    const path = findPath(map, { x: 0.5, y: 0.5 }, { x: 5.5, y: 0.5 });
    expect(path).toHaveLength(5);
  });
});

describe('Lobi: payload dari jaringan', () => {
  const map = roomMap('main');

  it('cuma x, y, facing yang dibaca; angka dijepit ke peta; sisanya dibuang', () => {
    expect(sanitizePosition({ x: 3.333, y: 4, facing: 'e', name: '<script>', userId: 'lain' }, map)).toEqual({ x: 3.33, y: 4, facing: 'e' });
    expect(sanitizePosition({ x: -50, y: 9999, facing: 'up' }, map)).toEqual({ x: 0.5, y: map.rows - 0.5, facing: 's' });
    expect(sanitizePosition({ x: '3', y: 4 }, map)).toBeNull();
    expect(sanitizePosition({ x: Number.NaN, y: 4 }, map)).toBeNull();
    expect(sanitizePosition({ x: Infinity, y: 4 }, map)).toBeNull();
    expect(sanitizePosition(null, map)).toBeNull();
    expect(sanitizePosition('x', map)).toBeNull();
  });

  it('emote cuma dari daftar resmi', () => {
    const id = '11111111-2222-4333-8444-555555555555';
    expect(sanitizeEmote({ userId: id, emote: 'wave', at: '2026-12-15T10:00:00Z' })).toEqual({ userId: id, emote: 'wave', at: Date.parse('2026-12-15T10:00:00Z') });
    expect(sanitizeEmote({ userId: id, emote: 'dance' })).toBeNull();
    expect(sanitizeEmote({ userId: 'bukan-uuid', emote: 'wave' })).toBeNull();
  });
});

describe('Lobi: gerak avatar', () => {
  const map = roomMap('main');

  it('jalan sesuai kecepatan, berhenti di tujuan', () => {
    let a = { ...avatarAt('u', 7.5, 8.5), path: [{ x: 10.5, y: 8.5 }] };
    a = advance(a, 0.5, map);
    expect(a.x).toBeCloseTo(7.5 + WALK_SPEED * 0.5, 6);
    expect(a.moving).toBe(true);
    expect(a.facing).toBe('e');
    a = advance(a, 5, map);
    expect(a).toMatchObject({ x: 10.5, y: 8.5, moving: false, path: [] });
  });

  it('reduced motion: langsung sampai tanpa animasi jalan', () => {
    const a = advance({ ...avatarAt('u', 7.5, 8.5), path: [{ x: 8.5, y: 8.5 }, { x: 8.5, y: 6.5 }] }, 0.016, map, true);
    expect(a).toMatchObject({ x: 8.5, y: 6.5, moving: false, facing: 'n' });
  });

  it('target jaringan tanpa peta: jauh = loncat, dekat = jalan lurus', () => {
    const a = avatarAt('u', 1.5, 1.5);
    expect(retarget(a, { x: 12.5, y: 10.5, facing: 'w' })).toMatchObject({ x: 12.5, y: 10.5, path: [], facing: 'w' });
    expect(retarget(a, { x: 2.5, y: 1.5, facing: 'e' }).path).toEqual([{ x: 2.5, y: 1.5 }]);
  });

  it('target jaringan pakai peta: jalan lewat A*, nggak nembus kursi', () => {
    const trailer = roomMap('trailer');
    const a = avatarAt('u', 2.5, 1.5);
    const r = retarget(a, { x: 2.5, y: 3.5, facing: 's' }, trailer);
    expect(r.path.at(-1)).toEqual({ x: 2.5, y: 3.5 });
    // Baris 2 (kursi) bisa diinjek, tapi tiap langkah tetap bertetangga.
    let prev = { x: a.x, y: a.y };
    for (const p of r.path) {
      expect(Math.max(Math.abs(p.x - prev.x), Math.abs(p.y - prev.y))).toBe(1);
      prev = p;
    }
    // Jauh tapi kejangkau = tetap jalan (nggak loncat).
    expect(retarget(avatarAt('u', 0.5, 0.5), { x: 12.5, y: 10.5, facing: 'w' }, trailer).path.length).toBeGreaterThan(5);
    // Diam di tempat = cuma ganti arah.
    expect(retarget(a, { x: 2.5, y: 1.5, facing: 'w' }, trailer)).toMatchObject({ path: [], facing: 'w' });
  });

  it('klip: jalan / emote / duduk di kursi / diam', () => {
    const now = 1000;
    const seat = { ...avatarAt('u', 13.5, 4.5) };
    expect(tileAt(map, 13.5, 4.5)).toBe('seat');
    expect(clipFor(seat, map, now)).toBe('sit');
    expect(clipFor({ ...seat, moving: true }, map, now)).toBe('walk');
    expect(clipFor({ ...avatarAt('u', 7.5, 8.5), emote: { kind: 'wave', until: now + 10 } }, map, now)).toBe('wave');
    expect(clipFor({ ...avatarAt('u', 7.5, 8.5), emote: { kind: 'wave', until: now - 10 } }, map, now)).toBe('idle');
  });
});
