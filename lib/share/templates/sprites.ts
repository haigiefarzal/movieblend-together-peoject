/**
 * Sprite pixel kartu share (desain original, digambar pakai kode, bukan file gambar). Bagian yang ikut warna selera
 * dua orang selalu dibagi kiri = A, kanan = B: ember popcorn bergaris A/B, hati separuh-separuh, mata hantu satu-satu.
 *
 * Satu kartu = satu sprite "pahlawan" yang dipilih dari genre film #1 di rak Tonton Bareng (lihat `motifFor`).
 * Output: grid kunci palet; template yang ngubah jadi <svg> kotak-kotak.
 */

export type SpriteKey = 'outline' | 'light' | 'lightShade' | 'gold' | 'goldShade' | 'a' | 'aShade' | 'b' | 'bShade' | 'ink';
export type SpriteGrid = (SpriteKey | null)[][];

export const MOTIFS = ['popcorn', 'ghost', 'heart', 'ufo', 'glasses', 'magnifier', 'rain', 'wand', 'cactus', 'camera', 'note', 'bolt', 'hourglass'] as const;
export type Motif = (typeof MOTIFS)[number];

/** Kotak tempat sprite digambar (satuan sel layout): semua motif diskalain biar ngisi kotak yang sama dengan ember popcorn. */
export const SPRITE_BOX = { width: 20, height: 22 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Popcorn (digambar pakai rumus, karena butirnya lingkaran-lingkaran)

const PW = SPRITE_BOX.width;
const PH = SPRITE_BOX.height;

/** Kernel popcorn: lingkaran-lingkaran kecil di atas ember (cx, cy, r) dalam satuan sel. */
const KERNELS: [number, number, number][] = [
  [5, 6.2, 2.6],
  [9.5, 4.6, 3],
  [14.5, 5.8, 2.7],
  // Dua butir paling atas mulai di baris 1, biar baris 0 kebagian garis luar.
  [7, 3.1, 2.2],
  [12.4, 2.9, 2.3],
  [3.6, 8.4, 1.8],
  [16.6, 8.2, 1.8],
  // Baris bawah yang nempel ke bibir ember, biar nggak ada celah gelap di atas bibir.
  [7.2, 8.4, 1.9],
  [10.6, 8.2, 2],
  [13.6, 8.5, 1.9],
];

export function popcornSprite(): SpriteGrid {
  const grid: SpriteGrid = Array.from({ length: PH }, () => Array<SpriteKey | null>(PW).fill(null));
  const set = (x: number, y: number, k: SpriteKey) => {
    if (x >= 0 && y >= 0 && x < PW && y < PH) grid[y]![x] = k;
  };

  // Kernel: isi gading, bayangan di kanan-bawah tiap butir, sedikit mentega di tengah.
  for (const [cx, cy, r] of KERNELS) {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < PW; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const shade = dx + dy > r * 0.7;
        const butter = Math.abs(dx + 0.6) < 0.6 && Math.abs(dy + 0.6) < 0.6 && r > 2.5;
        set(x, y, butter ? 'gold' : shade ? 'lightShade' : 'light');
      }
    }
  }

  // Bibir ember (baris 9) lalu badan ember meruncing ke bawah, garis vertikal A/B selebar 2 sel.
  for (let x = 1; x <= 18; x++) set(x, 9, x >= 16 ? 'lightShade' : 'light');
  const top = { l: 2, r: 17 };
  const bottom = { l: 5, r: 14 };
  for (let y = 10; y < PH - 1; y++) {
    const t = (y - 10) / (PH - 2 - 10);
    const l = Math.round(top.l + (bottom.l - top.l) * t);
    const r = Math.round(top.r + (bottom.r - top.r) * t);
    for (let x = l; x <= r; x++) {
      const stripeB = Math.floor((x - 2) / 2) % 2 === 1;
      const shade = x >= r - 1; // sisi kanan lebih gelap = volume
      set(x, y, stripeB ? (shade ? 'bShade' : 'b') : shade ? 'aShade' : 'a');
    }
  }
  return outlined(grid);
}

// ---------------------------------------------------------------------------------------------------------------
// Motif lain: pixel art tangan. Huruf = kunci palet, titik = kosong. Garis luar ditambah otomatis.

const INK: Record<string, SpriteKey> = { w: 'light', s: 'lightShade', y: 'gold', Y: 'goldShade', a: 'a', A: 'aShade', b: 'b', B: 'bShade', k: 'ink' };

const ART: Record<Exclude<Motif, 'popcorn'>, string[]> = {
  // Horor: hantu kain, mata kiri warna A, mata kanan warna B.
  ghost: [
    '....wwwwww....',
    '..wwwwwwwwww..',
    '.wwwwwwwwwwws.',
    'wwwwwwwwwwwwss',
    'wwwaawwwwbbwss',
    'wwwaawwwwbbwss',
    'wwwwwwwwwwwwss',
    'wwwwwkkkwwwwss',
    'wwwwwkkkwwwwss',
    'wwwwwwwwwwwwss',
    'wwwwwwwwwwwwss',
    'wwwwwwwwwwwwss',
    'wwww.wwww.wwss',
    '.ww...ww...ws.',
  ],
  // Romance: hati separuh A, separuh B.
  heart: [
    '..aaa....bbb..',
    '.aaaaa..bbbbb.',
    'aawaaaabbbbbbB',
    'awwaaaabbbbbbB',
    'aaaaaaabbbbbbB',
    'aaaaaaabbbbbbB',
    '.aaaaaabbbbbB.',
    '..aaaaabbbbB..',
    '...aaaabbbB...',
    '....aaabbB....',
    '.....aabB.....',
    '......ab......',
  ],
  // Sci-fi: piring terbang, kubah B, badan A, sorot cahaya emas.
  ufo: [
    '.....bbbb.....',
    '....bwwbbb....',
    '...bwwbbbbB...',
    '...bbbbbbbB...',
    '.aaaaaaaaaaaa.',
    'aayaaayaaayaaa',
    'AAAAAAAAAAAAAA',
    '..AAAAAAAAAA..',
    '..............',
    '....yyyyyY....',
    '...yyyyyyyY...',
    '..yyyyyyyyyY..',
  ],
  // Komedi: kacamata hidung-kumis mainan, lensa kiri A, kanan B.
  glasses: [
    'kkkkkkk..kkkkkkk',
    'kawaaak..kbwbbbk',
    'kaaaaakkkkbbbbbk',
    'kaaaaakwwkbbbbbk',
    'kkkkkkwwwskkkkkk',
    '.....wwwwss.....',
    '....kwwwwssk....',
    '..kkkkkkkkkkkk..',
    '.kkk........kkk.',
  ],
  // Misteri / kriminal / thriller: kaca pembesar.
  magnifier: [
    '...wwwww......',
    '..wbbbbbw.....',
    '.wbwwbbbbw....',
    '.wbwbbbbbs....',
    '.wbbbbbbbs....',
    '.wbbbbbbbs....',
    '..wbbbbbs.....',
    '...wsssssa....',
    '........aaa...',
    '.........aaa..',
    '..........aaA.',
    '...........AA.',
  ],
  // Drama: awan hujan, tetesannya gantian A/B.
  rain: [
    '....www.......',
    '..wwwwwww.ww..',
    '.wwwwwwwwwwwws',
    'wwwwwwwwwwwwss',
    'wwwwwwwwwwwwss',
    '.ssssssssssss.',
    '..............',
    '..a....b....a.',
    '.a....b....a..',
    '..............',
    '....b....a....',
    '...b....a.....',
  ],
  // Fantasi / animasi: tongkat sihir bintang, batangnya belang A/B.
  wand: [
    '...y............',
    '...y........w...',
    'yyyyyyy....www..',
    '.yyyyY......w...',
    '..yyY...........',
    '.yy.yYA.........',
    '.y...yaA........',
    '.......bB.......',
    '........bB......',
    '.........aA.....',
    '..w.......aA....',
    '.www.......bB...',
    '..w.........bB..',
    '.............ws.',
  ],
  // Western: kaktus warna B, bunga A, gundukan pasir.
  cactus: [
    '......aa......',
    '.....bbbB.....',
    '.....bwbB.....',
    '.b...bbbB.....',
    '.bB..bbbB...b.',
    '.bB..bwbB..bB.',
    '.bbbbbbbB..bB.',
    '..BBBbbbBbbbB.',
    '.....bbbBBBB..',
    '.....bwbB.....',
    '.....bbbB.....',
    '.....bbbB.....',
    '...yyyyyyyY...',
    '..yyyyyyyyyYY.',
  ],
  // Dokumenter: kamera film, dua gulungan di atas, lensa corong B.
  camera: [
    '..www.....www...',
    '.wwwws...wwwws..',
    'wwkwkws.wwkwkws.',
    'wwwwwws.wwwwwws.',
    'wwkwkws.wwkwkws.',
    '.wwwss...wwwss..',
    '..www.....www...',
    '.aaaaaaaaaaA....',
    '.aaaaaaaaaaA..bB',
    '.ayyaaaaaaaAbbbB',
    '.aaaaaaaaaaAbbbB',
    '.aaaaaaaaaaA..bB',
    '.AAAAAAAAAAA....',
    '.....ss.........',
    '....s..s........',
  ],
  // Musik: dua not balok, batang A, kepala B.
  note: [
    '....aaaaaaaaa.',
    '....aaaaaaaaa.',
    '....a.......a.',
    '....a.......a.',
    '....a.......a.',
    '....a.......a.',
    '....a.......a.',
    '..bba.....bba.',
    '.bbbb....bbbb.',
    '.bbbB....bbbB.',
    '..BB......BB..',
  ],
  // Aksi / petualangan / perang: petir tebal, atas A, bawah B.
  bolt: [
    '......aaaaaA..',
    '.....aaaaaA...',
    '....aaaaaA....',
    '...aaaaaA.....',
    '..aaaaaA......',
    '.aaaaaaaaaaA..',
    'aaaaaaaaaaA...',
    '.....bbbbB....',
    '....bbbbB.....',
    '...bbbbB......',
    '...bbbB.......',
    '..bbbB........',
    '..bbB.........',
    '.bbB..........',
    '.bB...........',
    'bB............',
  ],
  // Sejarah: jam pasir, pasir A turun jadi pasir B.
  hourglass: [
    'yyyyyyyyyyyY',
    '.wkkkkkkkkw.',
    '.wkkkkkkkkw.',
    '..waaaaaaw..',
    '...waaaaw...',
    '....waaw....',
    '.....ab.....',
    '....wkbw....',
    '...wkkbkw...',
    '..wkkbbbkw..',
    '.wkbbbbbbbw.',
    '.wbbbbbbbbw.',
    'yyyyyyyyyyyY',
  ],
};

/** Tambah garis luar 1 sel di sekeliling semua bentuk (biar kebaca di atas cahaya). Grid harus punya sisa 1 sel di tepi. */
function outlined(grid: SpriteGrid): SpriteGrid {
  const filled = grid.map((row) => row.map((c) => c !== null));
  return grid.map((row, y) =>
    row.map((c, x) => {
      if (c) return c;
      const near = filled[y]?.[x + 1] || filled[y]?.[x - 1] || filled[y + 1]?.[x] || filled[y - 1]?.[x];
      return near ? 'outline' : null;
    }),
  );
}

function fromArt(rows: string[]): SpriteGrid {
  const width = Math.max(...rows.map((r) => r.length)) + 2;
  const blank = () => Array<SpriteKey | null>(width).fill(null);
  const body = rows.map((r) => [null, ...[...r.padEnd(width - 2, '.')].map((ch) => INK[ch] ?? null), null]);
  return outlined([blank(), ...body, blank()]);
}

const cache = new Map<Motif, SpriteGrid>();

export function motifSprite(motif: Motif): SpriteGrid {
  let grid = cache.get(motif);
  if (!grid) {
    grid = motif === 'popcorn' ? popcornSprite() : fromArt(ART[motif]);
    cache.set(motif, grid);
  }
  return grid;
}

// ---------------------------------------------------------------------------------------------------------------
// Milih motif

/**
 * Genre TMDB (slug, lib/tmdb/genres.ts) -> motif. Urutan = prioritas: genre yang paling khas menang,
 * jadi horor-komedi = hantu, sci-fi aksi = piring terbang, drama romantis = hati.
 */
const GENRE_MOTIF: readonly (readonly [string, Motif])[] = [
  ['horror', 'ghost'],
  ['scienceFiction', 'ufo'],
  ['western', 'cactus'],
  ['music', 'note'],
  ['romance', 'heart'],
  ['documentary', 'camera'],
  ['history', 'hourglass'],
  ['animation', 'wand'],
  ['fantasy', 'wand'],
  ['mystery', 'magnifier'],
  ['crime', 'magnifier'],
  ['thriller', 'magnifier'],
  ['comedy', 'glasses'],
  ['war', 'bolt'],
  ['action', 'bolt'],
  ['adventure', 'bolt'],
  ['drama', 'rain'],
  ['family', 'popcorn'],
  ['tvMovie', 'popcorn'],
];

export function motifForGenres(slugs: readonly string[]): Motif | null {
  for (const [genre, motif] of GENRE_MOTIF) if (slugs.includes(genre)) return motif;
  return null;
}

/**
 * Motif kartu: genre film #1 Tonton Bareng (film yang posternya paling depan) -> genre yang sama-sama disukai
 * (alasan skor) -> persona -> popcorn.
 */
export function motifFor(input: { filmGenres?: readonly string[]; sharedGenre?: string | null; personas?: readonly string[] }): Motif {
  const fromFilm = input.filmGenres ? motifForGenres(input.filmGenres) : null;
  if (fromFilm) return fromFilm;
  const fromShared = input.sharedGenre ? motifForGenres([input.sharedGenre]) : null;
  if (fromShared) return fromShared;
  const p = input.personas ?? [];
  if (p.includes('horrorGremlin')) return 'ghost';
  if (p.includes('ghibliGuardian')) return 'wand';
  if (p.includes('festivalDuo') || p.includes('a24Devotee')) return 'camera';
  return 'popcorn';
}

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

/** Ukuran sel (px) biar grid ngisi kotak `box` tanpa keluar; popcorn = ukuran kotak itu sendiri. */
export function fitCell(grid: SpriteGrid, box: { width: number; height: number }): number {
  const h = grid.length;
  const w = grid[0]?.length ?? 1;
  return Math.max(1, Math.floor(Math.min(box.width / w, box.height / h)));
}
