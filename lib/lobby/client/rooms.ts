/**
 * Peta empat ruang Lobi (B7, Orang B tiruan/haigie). Id ruang = `lobby_rooms.id` di server (A7: main, trailer, horror,
 * animation). Ruang baru dari server yang belum punya peta pakai `main` sebagai cadangan.
 *
 * Legenda tile:
 *   .  lantai            s  kursi (bisa diinjek; diam di kursi = duduk, ketebak semua orang dari peta)
 *   C  konter popcorn    P  pot tanaman       T  loket tiket      L  lampu/lilin
 *   E  kuda-kuda lukis   R  tali antre (tiang + tali ke tetangga R)
 * Semua selain `.` dan `s` = nggak bisa dilewati. Desain original (bukan niru bioskop/film mana pun).
 */

export type TileKind = 'floor' | 'seat' | 'counter' | 'plant' | 'booth' | 'lamp' | 'easel' | 'rope';

const LEGEND: Record<string, TileKind> = {
  '.': 'floor',
  s: 'seat',
  C: 'counter',
  P: 'plant',
  T: 'booth',
  L: 'lamp',
  E: 'easel',
  R: 'rope',
};

export type RoomTheme = 'main' | 'trailer' | 'horror' | 'animation';

export interface RoomMap {
  theme: RoomTheme;
  cols: number;
  rows: number;
  tiles: TileKind[][];
  /** Titik muncul (diacak di sekitar sini biar nggak numpuk). */
  spawn: { x: number; y: number };
}

const MAPS: Record<RoomTheme, { spawn: { x: number; y: number }; rows: string[] }> = {
  // Lobi utama: konter popcorn di pojok, loket tiket, tali antre, kursi tunggu, tanaman.
  main: {
    spawn: { x: 7, y: 8 },
    rows: [
      'CCCCC......PP.',
      '..............',
      '..............',
      '.RRRRR........',
      '.............s',
      '..ss......ss.s',
      '..............',
      '..............',
      'T.............',
      'T.....ss......',
      '..............',
      'P............P',
    ],
  },
  // Ruang trailer: layar di dinding kanan atas, empat baris kursi.
  trailer: {
    spawn: { x: 7, y: 10 },
    rows: [
      '..............',
      '..............',
      '.ssss..ssss...',
      '..............',
      '.ssss..ssss...',
      '..............',
      '.ssss..ssss...',
      '..............',
      '.ssss..ssss...',
      '..............',
      '..............',
      'P............P',
    ],
  },
  // Lounge horor: remang, lilin, sofa berjajar.
  horror: {
    spawn: { x: 7, y: 9 },
    rows: [
      'L............L',
      '..............',
      '..sss....sss..',
      '..............',
      '......LL......',
      '..............',
      '..sss....sss..',
      '..............',
      '..............',
      '..............',
      'L............L',
      '..............',
    ],
  },
  // Lounge animasi: kuda-kuda lukis, bantal duduk warna-warni, tanaman.
  animation: {
    spawn: { x: 7, y: 9 },
    rows: [
      'E....P..P....E',
      '..............',
      '..s.s....s.s..',
      '..............',
      '......EE......',
      '..s.s....s.s..',
      '..............',
      '..............',
      '..............',
      '..............',
      '.P..........P.',
      '..............',
    ],
  },
};

function parse(theme: RoomTheme): RoomMap {
  const m = MAPS[theme];
  const tiles = m.rows.map((row) => [...row].map((ch) => LEGEND[ch] ?? 'floor'));
  return { theme, cols: m.rows[0]!.length, rows: m.rows.length, tiles, spawn: m.spawn };
}

const CACHE = new Map<RoomTheme, RoomMap>();

/** Peta buat id ruang server (`horror`, `animation`, …). */
export function roomMap(roomId: string): RoomMap {
  const theme: RoomTheme = roomId === 'trailer' || roomId === 'horror' || roomId === 'animation' ? roomId : 'main';
  let map = CACHE.get(theme);
  if (!map) {
    map = parse(theme);
    CACHE.set(theme, map);
  }
  return map;
}

export const ROOM_THEMES: readonly RoomTheme[] = ['main', 'trailer', 'horror', 'animation'];

export function tileAt(map: RoomMap, x: number, y: number): TileKind | null {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return null;
  return map.tiles[ty]![tx]!;
}

export const walkable = (map: RoomMap, x: number, y: number) => {
  const k = tileAt(map, x, y);
  return k === 'floor' || k === 'seat';
};

/** Lagi di tengah kursi? (Diam di sini = pose duduk.) */
export function onSeat(map: RoomMap, x: number, y: number): boolean {
  return tileAt(map, x, y) === 'seat' && Math.abs(x - Math.floor(x) - 0.5) < 0.2 && Math.abs(y - Math.floor(y) - 0.5) < 0.2;
}

/** Titik muncul: tile lantai kosong terdekat dari spawn, digeser pakai `seed` biar orang nggak numpuk. */
export function spawnPoint(map: RoomMap, seed: number): { x: number; y: number } {
  // `seed` milih cincin awal (0–2 tile dari spawn) + titik mulai di cincin itu, lalu makin jauh; biar orang yang masuk
  // barengan nggak numpuk di satu tile.
  const s = Math.abs(Math.floor(seed));
  const first = s % 3;
  const order = [...Array.from({ length: 6 - first }, (_, i) => first + i), ...Array.from({ length: first }, (_, i) => i)];
  for (const r of order) {
    const ring: [number, number][] = [];
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push([dx, dy]);
    const start = Math.floor(s / 3) % ring.length;
    for (let i = 0; i < ring.length; i++) {
      const [dx, dy] = ring[(i + start) % ring.length]!;
      const x = map.spawn.x + dx;
      const y = map.spawn.y + dy;
      if (tileAt(map, x, y) === 'floor') return { x: x + 0.5, y: y + 0.5 };
    }
  }
  return { x: map.spawn.x + 0.5, y: map.spawn.y + 0.5 };
}
