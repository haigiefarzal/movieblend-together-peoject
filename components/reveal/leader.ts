/**
 * Pita pembuka film (film leader) buat hitung mundur reveal: dua cincin, garis bidik, dan sapuan jarum yang ngisi
 * lingkaran tiap detik. Semua dalam sel (grid LEADER × LEADER), dihitung sekali. Fungsi murni, dites.
 */

export const LEADER = 33;
const C = (LEADER - 1) / 2;
export const LEADER_SLICES = 12;
const RINGS = [15, 12];

export interface Run {
  x: number;
  y: number;
  w: number;
}

function merge(cells: { x: number; y: number }[]): Run[] {
  const out: Run[] = [];
  const sorted = [...cells].sort((p, q) => p.y - q.y || p.x - q.x);
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && last.y === c.y && last.x + last.w === c.x) last.w++;
    else out.push({ x: c.x, y: c.y, w: 1 });
  }
  return out;
}

/** Sudut searah jarum jam dari jam 12, 0..2π. */
function clockAngle(dx: number, dy: number): number {
  const a = Math.atan2(dx, -dy);
  return a < 0 ? a + 2 * Math.PI : a;
}

export function leaderCells(): { rings: Run[]; cross: Run[]; slices: Run[][] } {
  const rings: { x: number; y: number }[] = [];
  const cross: { x: number; y: number }[] = [];
  const slices: { x: number; y: number }[][] = Array.from({ length: LEADER_SLICES }, () => []);
  for (let y = 0; y < LEADER; y++) {
    for (let x = 0; x < LEADER; x++) {
      const dx = x - C;
      const dy = y - C;
      const d = Math.hypot(dx, dy);
      if (RINGS.some((r) => Math.abs(d - r) < 0.5)) rings.push({ x, y });
      else if (dx === 0 || dy === 0) cross.push({ x, y });
      else if (d < RINGS[0]! - 0.5) {
        const s = Math.min(LEADER_SLICES - 1, Math.floor((clockAngle(dx, dy) / (2 * Math.PI)) * LEADER_SLICES));
        slices[s]!.push({ x, y });
      }
    }
  }
  return { rings: merge(rings), cross: merge(cross), slices: slices.map(merge) };
}
