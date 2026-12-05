import { walkable, type RoomMap } from './rooms';

/**
 * A* di grid tile Lobi (B7). 8 arah tanpa motong pojok (diagonal cuma kalau dua tile sampingnya juga bisa dilewati),
 * biaya diagonal √2, heuristik octile. Hasil = daftar titik tengah tile dari langkah pertama sampai tujuan (tanpa titik
 * awal). Tujuan nggak bisa dilewati → ke tile bisa-lewat terdekat dari tujuan itu. Batas node biar nggak berat di HP.
 */

const SQRT2 = Math.SQRT2;
const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export interface Tile {
  x: number;
  y: number;
}

const octile = (a: Tile, b: Tile) => {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy);
};

/** Tile bisa-lewat terdekat dari (x, y) (jarak Euclid), atau null kalau peta penuh halangan. */
export function nearestWalkable(map: RoomMap, x: number, y: number): Tile | null {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (walkable(map, tx, ty)) return { x: tx, y: ty };
  let best: Tile | null = null;
  let bestD = Infinity;
  for (let yy = 0; yy < map.rows; yy++)
    for (let xx = 0; xx < map.cols; xx++) {
      if (!walkable(map, xx, yy)) continue;
      const d = (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { x: xx, y: yy };
      }
    }
  return best;
}

/** Binary heap kecil (min) buat open set. */
class Heap {
  private items: { k: number; f: number }[] = [];
  get size() {
    return this.items.length;
  }
  push(k: number, f: number) {
    const a = this.items;
    a.push({ k, f });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]!.f <= a[i]!.f) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.f < a[m]!.f) m = l;
        if (r < a.length && a[r]!.f < a[m]!.f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top.k;
  }
}

export function findPath(map: RoomMap, from: { x: number; y: number }, to: { x: number; y: number }, maxNodes = 2000): { x: number; y: number }[] {
  const start = nearestWalkable(map, from.x, from.y);
  const goal = nearestWalkable(map, to.x, to.y);
  if (!start || !goal) return [];
  if (start.x === goal.x && start.y === goal.y) return [{ x: goal.x + 0.5, y: goal.y + 0.5 }];

  const W = map.cols;
  const key = (t: Tile) => t.y * W + t.x;
  const g = new Map<number, number>([[key(start), 0]]);
  const came = new Map<number, number>();
  const closed = new Set<number>();
  const open = new Heap();
  open.push(key(start), octile(start, goal));
  let expanded = 0;

  while (open.size && expanded < maxNodes) {
    const k = open.pop();
    if (closed.has(k)) continue;
    closed.add(k);
    expanded++;
    const cx = k % W;
    const cy = (k - cx) / W;
    if (cx === goal.x && cy === goal.y) {
      const out: { x: number; y: number }[] = [];
      let cur: number | undefined = k;
      while (cur !== undefined && cur !== key(start)) {
        const x = cur % W;
        out.push({ x: x + 0.5, y: (cur - x) / W + 0.5 });
        cur = came.get(cur);
      }
      return out.reverse();
    }
    const gc = g.get(k)!;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!walkable(map, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!walkable(map, cx + dx, cy) || !walkable(map, cx, cy + dy))) continue;
      const nk = ny * W + nx;
      if (closed.has(nk)) continue;
      const ng = gc + (dx !== 0 && dy !== 0 ? SQRT2 : 1);
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        came.set(nk, k);
        open.push(nk, ng + octile({ x: nx, y: ny }, goal));
      }
    }
  }
  return [];
}
