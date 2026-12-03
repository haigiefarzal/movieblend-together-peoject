/**
 * Sprite pixel kartu share (desain original). Digambar pakai kode, bukan file gambar, biar garis-garisnya
 * bisa ikut warna selera dua orang: ember popcorn bergaris A/B = "bagi popcorn" (docs/moments.md).
 * Output: grid kunci palet; template yang ngubah jadi <svg> kotak-kotak.
 */

export type SpriteKey = 'outline' | 'kernel' | 'kernelShade' | 'butter' | 'rim' | 'rimShade' | 'a' | 'aShade' | 'b' | 'bShade';
export type SpriteGrid = (SpriteKey | null)[][];

const W = 20;
const H = 22;

/** Kernel popcorn: lingkaran-lingkaran kecil di atas ember (cx, cy, r) dalam satuan sel. */
const KERNELS: [number, number, number][] = [
  [5, 6.2, 2.6],
  [9.5, 4.6, 3],
  [14.5, 5.8, 2.7],
  [7, 2.6, 2.2],
  [12.4, 2.4, 2.3],
  [3.6, 8.4, 1.8],
  [16.6, 8.2, 1.8],
  // Baris bawah yang nempel ke bibir ember, biar nggak ada celah gelap di atas bibir.
  [7.2, 8.4, 1.9],
  [10.6, 8.2, 2],
  [13.6, 8.5, 1.9],
];

export function popcornSprite(): SpriteGrid {
  const grid: SpriteGrid = Array.from({ length: H }, () => Array<SpriteKey | null>(W).fill(null));
  const set = (x: number, y: number, k: SpriteKey) => {
    if (x >= 0 && y >= 0 && x < W && y < H) grid[y]![x] = k;
  };

  // Kernel: isi gading, bayangan di kanan-bawah tiap butir, sedikit mentega di tengah.
  for (const [cx, cy, r] of KERNELS) {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < W; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const shade = dx + dy > r * 0.7;
        const butter = Math.abs(dx + 0.6) < 0.6 && Math.abs(dy + 0.6) < 0.6 && r > 2.5;
        set(x, y, butter ? 'butter' : shade ? 'kernelShade' : 'kernel');
      }
    }
  }

  // Bibir ember (baris 9) lalu badan ember meruncing ke bawah, garis vertikal A/B selebar 2 sel.
  for (let x = 1; x <= 18; x++) set(x, 9, x >= 16 ? 'rimShade' : 'rim');
  const top = { l: 2, r: 17 };
  const bottom = { l: 5, r: 14 };
  for (let y = 10; y < H - 1; y++) {
    const t = (y - 10) / (H - 2 - 10);
    const l = Math.round(top.l + (bottom.l - top.l) * t);
    const r = Math.round(top.r + (bottom.r - top.r) * t);
    for (let x = l; x <= r; x++) {
      const stripeB = Math.floor((x - 2) / 2) % 2 === 1;
      const shade = x >= r - 1; // sisi kanan lebih gelap = volume
      set(x, y, stripeB ? (shade ? 'bShade' : 'b') : shade ? 'aShade' : 'a');
    }
  }

  // Garis luar 1 sel di sekeliling semua bentuk (biar kebaca di atas cahaya).
  const filled = grid.map((row) => row.map((c) => c !== null));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (filled[y]![x]) continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => filled[y + dy!]?.[x + dx!]);
      if (near) grid[y]![x] = 'outline';
    }
  }
  return grid;
}

export const POPCORN = { width: W, height: H } as const;

/** Grid -> kotak SVG; sel sewarna berurutan di satu baris digabung biar elemennya sedikit. */
export function spriteRuns(grid: SpriteGrid): { x: number; y: number; w: number; key: SpriteKey }[] {
  const runs: { x: number; y: number; w: number; key: SpriteKey }[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      if (!key) {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === key) w++;
      runs.push({ x, y, w, key });
      x += w;
    }
  });
  return runs;
}
