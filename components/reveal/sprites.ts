/**
 * Sprite efek reveal (B3): desain original, digambar pakai kode (string grid, satu huruf = satu warna).
 * Titik = transparan. Warna `a`/`A`/`c`/`C` ikut warna selera A & B (var CSS), sisanya dari palet logo.
 */

export const FX_PALETTE: Record<string, string> = {
  k: '#11151a', // garis luar
  w: '#F0EFED', // gading
  g: '#B7BBC2', // abu wordmark
  G: '#7d838c',
  y: '#E9B949', // emas
  Y: '#B8862D',
  o: '#ED7524',
  r: '#E9462E',
  m: '#A12A7B',
  M: '#6f1d55',
  p: '#663698',
  b: '#2C5C8B',
  t: '#198294',
  n: '#9a7a52', // tumbleweed
  N: '#6b5236',
  l: '#9fd3e6', // keringat
  v: '#8e2a6e', // beludru kursi
  V: '#5e1a49',
  a: 'var(--mb-a)',
  A: 'color-mix(in oklch, var(--mb-a) 70%, black)',
  c: 'var(--mb-b)',
  C: 'color-mix(in oklch, var(--mb-b) 70%, black)',
};

export type SpriteRows = readonly string[];

/** Percikan bintang 7 × 7 (tos, salaman erat). */
export const SPARK: SpriteRows = ['...w...', '...y...', '.w.y.w.', 'wyywyyw', '.w.y.w.', '...y...', '...w...'];
/** Kilau kecil (bintang plus) 3 × 3. */
export const TWINKLE: SpriteRows = ['.y.', 'ywy', '.y.'];
/** Butir popcorn 3 × 3. */
export const KERNEL: SpriteRows = ['ww.', 'wyw', '.ww'];
/** Hati 7 × 7 dengan garis luar; `h` diganti warna. */
export const HEART: SpriteRows = ['.kk.kk.', 'khhkhhk', 'khwhhhk', 'khhhhhk', '.khhhk.', '..khk..', '...k...'];
/** Not balok 5 × 6. */
export const NOTE: SpriteRows = ['..www', '..w.w', '..w..', '..w..', 'www..', 'www..'];
/** Tetes keringat 3 × 4. */
export const SWEAT: SpriteRows = ['.l.', 'lll', 'lwl', '.l.'];
/** Kepulan debu 6 × 3. */
export const DUST: SpriteRows = ['.gg...', 'gggg.g', '.ggGg.'];
/** Remote TV 8 × 3 (dipegang dua tangan). */
export const REMOTE: SpriteRows = ['kkkkkkkk', 'kGrGyGtk', 'kkkkkkkk'];
/** Tumbleweed 7 × 7 (diputer 90° per langkah, tetap pixel). */
export const TUMBLEWEED: SpriteRows = ['.nnNnn.', 'nN.n.Nn', 'n.nNn.n', 'NnN.NnN', 'n.nNn.n', 'nN.n.Nn', '.nnNnn.'];
/** Earphone berbagi: earbud di telinga dekat masing-masing (3 sel jaraknya pas kepala miring), kabel nyatu ke bawah. */
export const EARBUDS: SpriteRows = ['w.w', 'g.g', '.g.', '.g.', '.g.', '.g.', '.w.'];
/**
 * Satu kursi bioskop dari belakang-depan (dudukan ketutup orang yang duduk) 13 × 18: sandaran beludru bertufting,
 * bantalan, kaki emas. Dipasang berderet tiap 13 sel (= jarak dua orang yang duduk sebelahan), plus kursi kosong di pinggir.
 */
export const SEAT: SpriteRows = [
  '.kkkkkkkkkkk.',
  'kvvvvvvvvvvvk',
  'kvVvvvVvvvVvk',
  'kvvvvvvvvvvvk',
  'kvvvvvvvvvvvk',
  'kvVvvvVvvvVvk',
  'kvvvvvvvvvvvk',
  'kvvvvvvvvvvvk',
  'kvVvvvVvvvVvk',
  'kvvvvvvvvvvvk',
  'kvvvvvvvvvvvk',
  'kkkkkkkkkkkkk',
  'kVVVVVVVVVVVk',
  'kkkkkkkkkkkkk',
  '.kyk.....kyk.',
  '.kYk.....kYk.',
  '.kYk.....kYk.',
  '.kkk.....kkk.',
];
export const SEAT_SPACING = 13;

/** Sobekan tiket 5 × 3, warna dari logo (`x` diganti), ujung kanan putih = bekas sobekan. */
export const TICKET: SpriteRows = ['xxxxw', 'x.xxw', 'xxxxw'];
export const TICKET_COLORS = ['#ED7524', '#E9462E', '#A12A7B', '#663698', '#2C5C8B', '#198294', '#E9B949'] as const;

/** Grid → kotak (sel sewarna berurutan digabung). `tint` ngganti huruf tertentu (h → warna hati, x → warna tiket). */
export function spriteRects(rows: SpriteRows, tint: Record<string, string> = {}): { x: number; y: number; w: number; fill: string }[] {
  const out: { x: number; y: number; w: number; fill: string }[] = [];
  rows.forEach((line, y) => {
    let x = 0;
    while (x < line.length) {
      const ch = line[x]!;
      if (ch === '.') {
        x++;
        continue;
      }
      let w = 1;
      while (line[x + w] === ch) w++;
      const fill = tint[ch] ?? FX_PALETTE[ch];
      if (fill) out.push({ x, y, w, fill });
      x += w;
    }
  });
  return out;
}

export function spriteSize(rows: SpriteRows): { w: number; h: number } {
  return { w: Math.max(...rows.map((r) => r.length)), h: rows.length };
}

/** Garis zig-zag "tatapan setrum" dari x1 ke x2 (sel), naik-turun 1 sel. Dipakai efek zap. */
export function zapCells(length: number, phase = 0): { x: number; y: number }[] {
  const wave = [0, -1, 0, 1];
  return Array.from({ length: Math.max(0, Math.round(length)) }, (_, x) => ({ x, y: wave[(x + phase) % 4]! }));
}

/** Pojok kiri atas sprite yang berpusat di (cx, cy), dibulatkan ke sel. Sama dengan scripts/preview-moments.ts. */
export function spriteOrigin(rows: SpriteRows, cx: number, cy: number): { x: number; y: number; w: number; h: number } {
  const { w, h } = spriteSize(rows);
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h };
}
