/**
 * Avatar pixel "Kru MovieBlend": cadangan sementara sampai public/rive/character.riv jadi (keputusan owner 4 Des 2026).
 * Desain original, digambar pakai kode. Grid 22 × 28 sel, figur menghadap depan, kaki di baris 26.
 *
 * Satu huruf = satu kunci palet (palette.ts). Titik = transparan. Garis luar gelap ditambah otomatis di compose.ts,
 * jadi gambar cuma isi warnanya. Tiap baris wajib 22 karakter (dites).
 *
 *   s kulit · S kulit bayangan · p pipi · m mulut · e mata · w putih
 *   h rambut · H rambut bayangan · l kilau rambut
 *   c kain netral · C bayangannya · g warna selera · G bayangannya
 *   n celana · N bayangannya · o sepatu · O bayangannya · d denim · D bayangannya
 *   q kain gelap · Q bayangannya · y emas · Y emas tua · r kelopak · R kelopak tua · u kantung mata
 *   b sampul buku · B bayangannya · k garis tegas (manual)
 *
 * Slug = slug item di supabase/migrations/20261209000001_items_seed.sql + 20261216000001_film_costumes.sql (sama dengan
 * enum di character.riv).
 *
 * Kostum film (film.ts) boleh punya warna sendiri: angka `0`–`9` di gambarnya = `colors[angka]` item itu. Di grid
 * jadi kunci `<slug>:<angka>` (lihat `ITEM_COLORS`), jadi dua kostum nggak pernah rebutan warna.
 */
import { FILM_ACCESSORIES, FILM_OUTFITS } from './film';

export const GRID_W = 22;
export const GRID_H = 28;

export interface Layer {
  /** Baris pertama layer di grid. */
  y0: number;
  rows: string[];
}

const L = (y0: number, ...rows: string[]): Layer => ({ y0, rows });

// ---------------------------------------------------------------------------------------------------------------
// Badan dasar (kepala besar ala chibi). Tangan: kanan karakter = kiri layar (x 5), kiri karakter = kanan layar (x 16).

export const BODY = L(
  4,
  '.......ssssssss.......',
  '......sssssssssS......',
  '......sssssssssS......',
  '......sssssssssS......',
  '......ssessssesS......',
  '......ssessssesS......',
  '......spsssssspS......',
  '......ssssmmsssS......',
  '.......sssssssS.......',
  '.........SSSS.........',
  '......cccccccccC......',
  '.....cccccccccccC.....',
  '.....c.cccccccC.C.....',
  '.....c.cccccccC.C.....',
  '.....c.cccccccC.C.....',
  '.....s.cccccccC.S.....',
  '.......nnnnnnnN.......',
  '.......nnnnnnnN.......',
  '.......nnN..nnN.......',
  '.......nnN..nnN.......',
  '.......nnN..nnN.......',
  '.......nnN..nnN.......',
  '......oooO..oooO......',
);

/** Posisi tangan (anchor aksesori tangan). handR = tangan kanan karakter (kiri layar). */
export const HANDS = { handR: [5, 19], handL: [16, 19] } as const satisfies Record<string, readonly [number, number]>;

// ---------------------------------------------------------------------------------------------------------------
// Rambut

const HAIR_TOP = [
  '.......hhhhhhhh.......',
  '......hhhhhhhhhH......',
  '.....hhhlhhhhhhhH.....',
  '.....hhhhhhhhhhhH.....',
];

export const HAIR: Record<string, Layer> = {
  default: L(3, ...HAIR_TOP, '.....hhh.hh..h.hH.....', '.....h..........H.....', '.....h..........H.....'),
  bob: L(
    3,
    ...HAIR_TOP,
    '.....hhhhhhhhhhHH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hhh......HHH.....',
  ),
  curly: L(
    2,
    '......hh.hhh.hh.......',
    '.....hhhhhhhhhhhH.....',
    '....hhhlhhhhhhhhHH....',
    '....hhhhhhHhhhhhHH....',
    '....hhHhhhhhhhHhhH....',
    '....hhhh.hh.hhh.HH....',
    '....hhh........hHH....',
    '....hh..........HH....',
    '.....h..........H.....',
  ),
  buzz: L(4, '.......hhhhhhhh.......', '......hHhhHhhHhH......', '......h........H......'),
  long: L(
    3,
    ...HAIR_TOP,
    '.....hhhhhhhhhhHH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '.....hh........HH.....',
    '....hhh........HHH....',
    '....hh..........HH....',
    '....hh..........HH....',
    '....h............H....',
  ),
  bun: L(
    1,
    '.........hhhh.........',
    '........hhlhhH........',
    ...HAIR_TOP,
    '.....hhhhh.....hH.....',
    '.....h..........H.....',
    '.....h..........H.....',
  ),
};

// ---------------------------------------------------------------------------------------------------------------
// Outfit. `sleeve` = warna lengan (dipakai pose yang mindahin tangan), `pants` = warna celana (dipakai pose duduk).

export interface Outfit {
  body: Layer;
  /** Tudung yang dipakai di kepala: nutup rambut. */
  hood?: Layer;
  /** Digambar di belakang badan (jubah). */
  back?: Layer;
  /** Warna khusus item ini: angka di gambar → hex. */
  colors?: Readonly<Record<string, string>>;
  sleeve: string;
  sleeveShade: string;
  pants: string;
  pantsShade: string;
}

export const OUTFITS: Record<string, Outfit> = {
  // Kaos lengan pendek warna selera, kerah netral.
  'default-outfit': {
    body: L(
      14,
      '......gggccccggG......',
      '.....gggggggggggG.....',
      '.....g.gggggggG.G.....',
      '.....s.gggggggG.S.....',
      '.....s.gggggggG.S.....',
      '.....s.gggggggG.S.....',
    ),
    sleeve: 's',
    sleeveShade: 'S',
    pants: 'n',
    pantsShade: 'N',
  },
  hoodie: {
    body: L(
      13,
      '.......GG....GG.......',
      '......gggwggwggG......',
      '.....ggggwggwgggG.....',
      '.....g.gggggggG.G.....',
      '.....g.gggggggG.G.....',
      '.....g.gGGGGGGG.G.....',
      '.....s.gggggggG.S.....',
    ),
    sleeve: 'g',
    sleeveShade: 'G',
    pants: 'n',
    pantsShade: 'N',
  },
  cardigan: {
    body: L(
      14,
      '......gggccccggG......',
      '.....gggggccggggG.....',
      '.....g.gggccggG.G.....',
      '.....g.ggyccggG.G.....',
      '.....g.gggccggG.G.....',
      '.....s.ggyccggG.S.....',
    ),
    sleeve: 'g',
    sleeveShade: 'G',
    pants: 'n',
    pantsShade: 'N',
  },
  'denim-jacket': {
    body: L(
      14,
      '......dddggggddD......',
      '.....ddddggggdddD.....',
      '.....d.DdggggdD.D.....',
      '.....d.ddggggdD.D.....',
      '.....d.ddggggdD.D.....',
      '.....s.DDggggDD.S.....',
    ),
    sleeve: 'd',
    sleeveShade: 'D',
    pants: 'n',
    pantsShade: 'N',
  },
  turtleneck: {
    body: L(
      13,
      '........gggggG........',
      '......gggggggggG......',
      '.....gggggggggggG.....',
      '.....g.gggggggG.G.....',
      '.....g.gGgggGgG.G.....',
      '.....g.gggggggG.G.....',
      '.....s.gggggggG.S.....',
    ),
    sleeve: 'g',
    sleeveShade: 'G',
    pants: 'n',
    pantsShade: 'N',
  },
  overalls: {
    body: L(
      14,
      '......ccgccccgcC......',
      '.....cccgccccgccC.....',
      '.....c.cyggggyC.C.....',
      '.....c.cggGGggC.C.....',
      '.....c.cggggggC.C.....',
      '.....s.cggggggC.S.....',
      '.......gggggggG.......',
      '.......gggggggG.......',
      '.......ggG..ggG.......',
      '.......ggG..ggG.......',
      '.......ggG..ggG.......',
      '.......ggG..ggG.......',
    ),
    sleeve: 'c',
    sleeveShade: 'C',
    pants: 'g',
    pantsShade: 'G',
  },
  // Item selera horor: tudung gremlin bertelinga + gigi di pinggir tudung, aksen warna selera.
  'horror-gremlin-hoodie': {
    body: L(
      13,
      '.......QQ....QQ.......',
      '......qqqgqqgqqQ......',
      '.....qqqqgqqgqqqQ.....',
      '.....q.qqqqqqqQ.Q.....',
      '.....q.qqqqqqqQ.Q.....',
      '.....q.qgggggqQ.Q.....',
      '.....s.qqqqqqqQ.S.....',
    ),
    hood: L(
      2,
      '......q........Q......',
      '......qq......QQ......',
      '......qqqqqqqqqQ......',
      '.....qqqqqqqqqqqQ.....',
      '.....qqqqqqqqqqqQ.....',
      '.....qqwqwqwqwqQQ.....',
      '.....qq........QQ.....',
      '.....qq........QQ.....',
      '.....qq........QQ.....',
      '.....qq........QQ.....',
      '.....qq........QQ.....',
    ),
    sleeve: 'q',
    sleeveShade: 'Q',
    pants: 'n',
    pantsShade: 'N',
  },
  ...FILM_OUTFITS,
};

// ---------------------------------------------------------------------------------------------------------------
// Pose (item `pose`). Operasi sel: huruf `v`/`t` = warna lengan/bayangan outfit yang lagi dipakai, `x` = hapus.

export type CellOp = readonly [x: number, y: number, key: string];

export const POSES: Record<string, CellOp[]> = {
  idle: [],
  // Tangan kanan di dagu.
  thinker: [
    [5, 17, 'x'],
    [5, 18, 'x'],
    [5, 19, 'x'],
    [6, 16, 'v'],
    [7, 15, 't'],
    [7, 14, 't'],
    [7, 13, 's'],
    [8, 13, 's'],
  ],
  // Megang ember popcorn di depan dada (garis merah-putih, butir gading + mentega).
  'popcorn-hold': [
    [5, 18, 'x'],
    [5, 19, 'x'],
    [16, 18, 'x'],
    [16, 19, 'x'],
    [6, 17, 'v'],
    [15, 17, 't'],
    ...cells(8, 15, ['.wwyw.', 'wywwww', 'rwrwrw', 'rwrwrw', '.wrwr.', '.rwrw.']),
    [7, 18, 's'],
    [14, 18, 'S'],
  ],
};

/** Klip `wave`: tangan kiri (kanan layar) diangkat, dua frame. */
export const WAVE: CellOp[][] = [
  [[16, 16, 'x'], [16, 17, 'x'], [16, 18, 'x'], [16, 19, 'x'], [17, 14, 'v'], [17, 13, 'v'], [17, 12, 's'], [17, 11, 's']],
  [[16, 16, 'x'], [16, 17, 'x'], [16, 18, 'x'], [16, 19, 'x'], [17, 14, 'v'], [18, 13, 'v'], [18, 12, 's'], [19, 11, 's']],
];

// ---------------------------------------------------------------------------------------------------------------
// Aksesori per soket (item `accessory` / `aura`). `at` = posisi tetap; `hand` = nempel ke tangan (disembunyikan
// kalau pose/klip lagi make tangan itu).

// ---------------------------------------------------------------------------------------------------------------
// Lengan buat momen berdua (B3, docs/moments.md). "Dekat" = lengan di kanan layar (x 16), yang ngadep partner;
// karakter kanan digambar dicermin, jadi lengan dekatnya otomatis ngadep ke kiri. "Jauh" = lengan kiri layar (x 5).
// Tangan dekat yang ketemu tangan partner selalu di kolom 19–20 (salaman, tos) atau 17–18 (gandengan, panco):
// koreografi di components/reveal/choreography.ts ngatur jarak dua karakter biar tangannya nempel pas.

const NEAR_CLEAR: CellOp[] = [
  [16, 16, 'x'],
  [16, 17, 'x'],
  [16, 18, 'x'],
  [16, 19, 'x'],
];
const FAR_CLEAR: CellOp[] = [
  [5, 16, 'x'],
  [5, 17, 'x'],
  [5, 18, 'x'],
  [5, 19, 'x'],
];

export const ARM_POSES = ['down', 'reach', 'shake', 'fist', 'high', 'hug', 'pat', 'salute', 'throw', 'toss', 'hold', 'wrestle', 'cheer'] as const;
export type ArmPose = (typeof ARM_POSES)[number];

export const ARMS: Record<ArmPose, CellOp[]> = {
  down: [],
  // Salaman: lengan lurus setinggi dada, jempol di atas.
  reach: [...NEAR_CLEAR, [16, 16, 'v'], [17, 16, 'v'], [18, 16, 't'], [19, 16, 's'], [20, 16, 's'], [19, 15, 's']],
  // Frame kedua salaman: tangan turun satu sel (digoyang bareng partner).
  shake: [...NEAR_CLEAR, [16, 16, 'v'], [17, 16, 'v'], [18, 17, 't'], [19, 17, 's'], [20, 17, 's'], [19, 16, 's']],
  // Kepalan 2 × 2 (tos kepalan, rebutan remote).
  fist: [...NEAR_CLEAR, [16, 16, 'v'], [17, 16, 'v'], [18, 16, 't'], [19, 15, 's'], [20, 15, 's'], [19, 16, 's'], [20, 16, 'S']],
  // Tos tinggi: lengan serong ke atas, telapak 2 × 2.
  high: [...NEAR_CLEAR, [17, 14, 'v'], [18, 13, 'v'], [19, 12, 't'], [19, 11, 's'], [20, 11, 's'], [19, 10, 's'], [20, 10, 's']],
  // Peluk samping: lengan dekat nyebrang ke bahu partner.
  hug: [...NEAR_CLEAR, [16, 16, 'v'], [17, 15, 'v'], [18, 15, 'v'], [19, 15, 't'], [20, 15, 's'], [20, 14, 's']],
  // Tepuk punggung: tangan peluk diangkat satu sel (gantian sama `hug`).
  pat: [...NEAR_CLEAR, [16, 16, 'v'], [17, 15, 'v'], [18, 14, 'v'], [19, 14, 't'], [20, 13, 's'], [20, 14, 's']],
  // Hormat pakai tangan jauh: siku keluar, telapak di alis.
  salute: [...FAR_CLEAR, [4, 15, 'v'], [4, 14, 'v'], [4, 13, 'v'], [4, 12, 't'], [5, 11, 't'], [5, 10, 's'], [6, 9, 's'], [7, 9, 's']],
  // Ancang-ancang lempar popcorn: lengan dekat tegak, sebutir popcorn di tangan.
  throw: [...NEAR_CLEAR, [17, 14, 'v'], [17, 13, 'v'], [17, 12, 't'], [17, 11, 's'], [18, 11, 's'], [17, 10, 'w'], [18, 10, 'y']],
  // Habis ngelempar: lengan lurus ke depan, telapak terbuka.
  toss: [...NEAR_CLEAR, [16, 16, 'v'], [17, 15, 'v'], [18, 15, 't'], [19, 14, 's'], [20, 14, 's'], [20, 13, 's']],
  // Gandengan: lengan dekat turun serong, tangan di celah antara dua karakter.
  hold: [...NEAR_CLEAR, [16, 16, 'v'], [16, 17, 'v'], [17, 18, 't'], [17, 19, 's'], [18, 19, 's']],
  // Adu panco: lengan bawah tegak, tangan ketemu partner di tengah.
  wrestle: [...NEAR_CLEAR, [16, 16, 'v'], [17, 16, 'v'], [18, 15, 't'], [18, 14, 's'], [18, 13, 's']],
  // Dua tangan ke atas (seneng, ketawa).
  cheer: [...NEAR_CLEAR, ...FAR_CLEAR, [17, 14, 'v'], [17, 13, 't'], [17, 12, 's'], [17, 11, 's'], [4, 14, 'v'], [4, 13, 't'], [4, 12, 's'], [4, 11, 's']],
};

export interface Accessory {
  layer: Layer;
  /** Geser x layer (layer ditulis mulai kolom 0). */
  x0?: number;
  /** Cuma digambar kalau sel tangan ini masih kulit. */
  hand?: keyof typeof HANDS;
  /** Digambar di belakang badan. */
  behind?: boolean;
  /** Frame kedua (aura bergerak). */
  alt?: Layer;
  /** Warna khusus item ini: angka di gambar → hex. */
  colors?: Readonly<Record<string, string>>;
}

export const ACCESSORIES: Record<string, Accessory> = {
  // Item selera "mata kritikus": kacamata bulat emas.
  'critic-eye-glasses': {
    layer: L(7, '.......yyy..yyy.......', '......Yy.yyyy.yY......', '.......y.y..y.y.......', '.......YYY..YYY.......'),
  },
  // Item selera "maraton": kelopak setengah turun + kantung mata.
  'marathoner-eyes': {
    layer: L(8, '........S....S........', '......................', '........u....u........'),
  },
  // Jam pasir di tangan kanan.
  'time-traveler-hourglass': {
    hand: 'handR',
    x0: 2,
    layer: L(16, 'YYY', 'wyw', '.y.', 'wyw', 'YYY'),
  },
  // Buku sketsa spiral + pensil di tangan kiri.
  'animator-sketchbook': {
    hand: 'handL',
    x0: 17,
    layer: L(15, '...y', 'wbby', 'bbbB', 'wbwB', 'bbbB', 'wbbB'),
  },
  // Aura kelopak mawar (dua frame, kelopak turun pelan).
  'rose-petals': {
    behind: true,
    layer: L(
      3,
      '...................rR.',
      '..rR..................',
      '......................',
      '......................',
      '.....................r',
      '...................rR.',
      '.r....................',
      '.R....................',
      '......................',
      '......................',
      '......................',
      '......................',
      '...................rR.',
      '..rR..................',
      '......................',
      '......................',
      '.....................r',
      '..r..................R',
      '..R...................',
    ),
    alt: L(
      4,
      '..................rR..',
      '...rR.................',
      '......................',
      '......................',
      '.....................R',
      '..................rR..',
      '.R....................',
      '.r....................',
      '......................',
      '......................',
      '......................',
      '......................',
      '..................rR..',
      '...rR.................',
      '......................',
      '......................',
      '.....................R',
      '...r.................r',
      '...R..................',
    ),
  },
  ...FILM_ACCESSORIES,
};

/** Kunci warna khusus item di grid: `<slug>:<angka>`. */
export const colorKey = (slug: string, ch: string) => `${slug}:${ch}`;

/** Semua warna khusus kostum (masuk ke palet avatar). */
export const ITEM_COLORS: Readonly<Record<string, string>> = Object.fromEntries(
  [...Object.entries(OUTFITS), ...Object.entries(ACCESSORIES)].flatMap(([slug, item]) =>
    Object.entries(item.colors ?? {}).map(([ch, hex]) => [colorKey(slug, ch), hex] as const),
  ),
);

function cells(x0: number, y0: number, rows: string[]): CellOp[] {
  const out: CellOp[] = [];
  rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && out.push([x0 + dx, y0 + dy, ch])));
  return out;
}
