/**
 * Koleksi kostum film buat avatar pixel (Orang B tiruan/haigie, permintaan owner 4 Des). Rencana + daftar: docs/film-costumes.md.
 *
 * Nama item = "Karakter – Film" (key `item.<slug>`), slug `<karakter>-<film>`, mis. `tyler-durden-fight-club`. Tiap kostum
 * punya warna sendiri: angka `0`–`9` di gambar = `colors[angka]` (jadi kunci `<slug>:<angka>` di palet), huruf = palet
 * avatar biasa (kulit `s/S`, putih `w`, dst). Badan dasar + koordinat: lihat `BODY` di art.ts (bahu baris 14, tangan
 * baris 19 di x 5 / 16, kaki x 7–9 & 12–14 baris 22–25, sepatu baris 26).
 *
 * Gaya sengaja mirip kostum aslinya (keputusan owner 4 Des, pengecualian aturan "kosmetik original" khusus koleksi film).
 * Kalau nanti harus diganti versi "terinspirasi" (risiko merek, docs/film-costumes.md), cukup ubah gambarnya: slug tetap.
 *
 * File ini cuma boleh `import type` dari art.ts (art.ts yang ngimpor file ini, jadi impor nilai bakal muter).
 */
import type { Accessory, Layer, Outfit } from './art';

const L = (y0: number, ...rows: string[]): Layer => ({ y0, rows });

/** Kaki celana 6 baris (20–25) satu warna. */
const legs = (c: string, sh: string): string[] => [
  `.......${c.repeat(7)}${sh}.......`,
  `.......${c.repeat(7)}${sh}.......`,
  ...Array.from({ length: 4 }, () => `.......${c}${c}${sh}..${c}${c}${sh}.......`),
];

/** Jubah di belakang badan: kelihatan di samping lengan, di bawah bahu, dan di sela kaki. */
const cape = (c: string, sh: string): Layer =>
  L(
    13,
    `.......${c.repeat(7)}${sh}.......`,
    `.....${c.repeat(11)}${sh}.....`,
    ...Array.from({ length: 3 }, () => `....${c.repeat(13)}${sh}....`),
    ...Array.from({ length: 6 }, () => `...${c.repeat(15)}${sh}...`),
    `....${c}.${c.repeat(10)}.${sh}....`,
  );

export const FILM_OUTFITS: Readonly<Record<string, Outfit>> = {
  // ----------------------------------------------------------------------------------------------------------- Fight Club
  // Jaket kulit merah kerah lebar, kemeja motif mustard di dalam.
  'tyler-durden-fight-club': {
    colors: { 1: '#9B1C1C', 2: '#64101A', 3: '#D9A441', 4: '#7A3B12', 5: '#C4342D' },
    body: L(
      13,
      '........5....5........',
      '......1153433512......',
      '.....111534435112.....',
      '.....1.11343412.2.....',
      '.....1.11434312.2.....',
      '.....1.11343412.2.....',
      '.....s.11434312.S.....',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: 'n',
    pantsShade: 'N',
  },
  // Kemeja kantor putih, dasi longgar, celana bahan abu, sepatu pantofel.
  'the-narrator-fight-club': {
    colors: { 1: '#E8E6E1', 2: '#B9BCC4', 3: '#7C2D2D', 4: '#521B1B', 5: '#6B6E75', 6: '#4D5057', 7: '#2A2420' },
    body: L(
      13,
      '.........1..1.........',
      '......1111331112......',
      '.....111113411112.....',
      '.....1.11134112.2.....',
      '.....1.11134112.2.....',
      '.....1.11131112.2.....',
      '.....s.11111112.S.....',
      ...legs('5', '6'),
      '......7777..7777......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '5',
    pantsShade: '6',
  },
  // Mantel bulu gelap kebuka, gaun hitam, stoking, sepatu hak.
  'marla-singer-fight-club': {
    colors: { 1: '#5A4536', 2: '#3B2D24', 3: '#7A6352', 4: '#1E1E24', 5: '#2A2A33', 6: '#17161B' },
    body: L(
      13,
      '.......33....33.......',
      '......3314444132......',
      '.....113144441112.....',
      '.....1.11444412.2.....',
      '.....1.11444412.2.....',
      '.....1.11444412.2.....',
      '.....s.11444412.S.....',
      '.......11444412.......',
      '......1114444112......',
      '......3333333333......',
      '.......555..555.......',
      '.......555..555.......',
      '.......555..555.......',
      '......6666..6666......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '5',
    pantsShade: '4',
  },

  // -------------------------------------------------------------------------------------------- Little Miss Sunshine
  // Baju kontes merah berkilau + selempang gading menyilang, kaus kaki putih, sepatu merah.
  'olive-hoover-little-miss-sunshine': {
    colors: { 1: '#D7263D', 2: '#9C1A2C', 3: '#F3E9DC', 4: '#CFC3B2', 5: '#FF8A98' },
    body: L(
      14,
      '......1311111112......',
      '.....113311111112.....',
      '.....s.13311112.S.....',
      '.....s.11331112.S.....',
      '.....s.11133112.S.....',
      '.....s.11114312.S.....',
      '......1151111512......',
      '......1111111112......',
      '.......ssS..ssS.......',
      '.......ssS..ssS.......',
      '.......wwC..wwC.......',
      '.......wwC..wwC.......',
      '......1112..1112......',
    ),
    sleeve: 's',
    sleeveShade: 'S',
    pants: '1',
    pantsShade: '2',
  },
  // Kaos gelap bersablon tulisan kecil, jins.
  'dwayne-hoover-little-miss-sunshine': {
    colors: { 1: '#4A4A52', 2: '#33333A', 3: '#D9D6CF' },
    body: L(
      14,
      '......1112222112......',
      '.....111111111112.....',
      '.....s.11333312.S.....',
      '.....s.11313312.S.....',
      '.....s.11111112.S.....',
      '.....s.11111112.S.....',
      ...legs('d', 'D'),
    ),
    sleeve: 's',
    sleeveShade: 'S',
    pants: 'd',
    pantsShade: 'D',
  },

  // ---------------------------------------------------------------------------------------------------- Justice League
  // Biru, perisai S kuning-merah, sabuk kuning, celana dalam merah, sepatu bot merah, jubah merah.
  'superman-justice-league': {
    colors: { 1: '#2A5BC8', 2: '#1C3E8E', 3: '#D42A2F', 4: '#F2C230', 5: '#94191D' },
    back: cape('3', '5'),
    body: L(
      14,
      '......1111111112......',
      '.....111444444112.....',
      '.....1.14333342.2.....',
      '.....1.11433412.2.....',
      '.....1.11144112.2.....',
      '.....s.44444444.S.....',
      '.......33333335.......',
      '.......33333335.......',
      '.......112..112.......',
      '.......112..112.......',
      '.......112..112.......',
      '.......335..335.......',
      '......3335..3335......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '1',
    pantsShade: '2',
  },
  // Baju abu gelap, logo kelelawar hitam, sabuk emas, sarung tangan + bot gelap, cowl bertelinga, jubah hitam.
  'batman-justice-league': {
    colors: { 1: '#5B606B', 2: '#3F434C', 3: '#15171B', 4: '#C9A227', 5: '#353943', 6: '#2C2F37', 7: '#1E2026', 8: '#262930' },
    back: cape('5', '8'),
    hood: L(
      2,
      '.......6......7.......',
      '.......66....77.......',
      '......6666666667......',
      '.....666666666667.....',
      '.....666666666667.....',
      '.....666666666667.....',
      '.....666w6666w667.....',
      '.....666666666667.....',
      '.....66........67.....',
      '.....66........67.....',
      '......6........7......',
    ),
    body: L(
      14,
      '......1111111112......',
      '.....111111111112.....',
      '.....1.13133132.2.....',
      '.....1.13333332.2.....',
      '.....1.11311312.2.....',
      '.....6.44444444.7.....',
      ...legs('1', '2').slice(0, 5),
      '.......667..667.......',
      '......6667..6667......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '1',
    pantsShade: '2',
  },
  // Korset merah + lambang W emas, gelang emas, sabuk emas, rok biru berbintang, bot merah.
  'wonder-woman-justice-league': {
    colors: { 1: '#B3202B', 2: '#7C1520', 3: '#E2B43A', 4: '#A97F1F', 5: '#1F3C8A', 6: '#152A61' },
    body: L(
      14,
      '......ss111111sS......',
      '.....ss13311331SS.....',
      '.....s.11333312.S.....',
      '.....s.11111112.S.....',
      '.....3.11111112.4.....',
      '.....s.33333334.S.....',
      '......55w555w556......',
      '......5555555556......',
      '.......ssS..ssS.......',
      '.......ssS..ssS.......',
      '.......112..112.......',
      '.......112..112.......',
      '......1112..1112......',
    ),
    sleeve: 's',
    sleeveShade: 'S',
    pants: '5',
    pantsShade: '6',
  },
  // Merah, lambang petir emas di lingkaran putih, topeng bersayap petir.
  'the-flash-justice-league': {
    colors: { 1: '#C4161C', 2: '#8A0F14', 3: '#F2C230', 4: '#B8862D' },
    hood: L(
      3,
      '.......11111111.......',
      '......1111111112......',
      '....3.1111111112.4....',
      '.....311111111124.....',
      '....3.1111111112.4....',
      '......11.1111.12......',
      '......11.1111.12......',
      '......1........2......',
      '......1........2......',
    ),
    body: L(
      14,
      '......1111111112......',
      '.....1111ww3w1112.....',
      '.....1.11w33w12.2.....',
      '.....1.11w3ww12.2.....',
      '.....1.11111112.2.....',
      '.....1.33333334.2.....',
      ...legs('1', '2').slice(0, 5),
      '.......334..334.......',
      '......3334..3334......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '1',
    pantsShade: '2',
  },
  // Baju sisik oranye, sarung tangan + celana hijau, sabuk emas.
  'aquaman-justice-league': {
    colors: { 1: '#E8862A', 2: '#B05E14', 3: '#F6B25A', 4: '#2F8F4E', 5: '#1F6235', 6: '#E2B43A' },
    body: L(
      14,
      '......1313131312......',
      '.....131313131312.....',
      '.....1.31313132.2.....',
      '.....1.13131312.2.....',
      '.....1.31313132.2.....',
      '.....4.66666666.5.....',
      ...legs('4', '5'),
      '......4445..4445......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '4',
    pantsShade: '5',
  },
  // Pelat logam perak + pelat gelap, lampu merah di dada, separuh wajah logam dengan mata merah.
  'cyborg-justice-league': {
    colors: { 1: '#B9C0C8', 2: '#7E8792', 3: '#3B414A', 4: '#E02A2A' },
    hood: L(
      3,
      '.......11111111.......',
      '......1111111112......',
      '......1111111112......',
      '......1111111112......',
      '...........11112......',
      '...........11412......',
      '...........11412......',
      '............1112......',
      '............1112......',
      '............112.......',
    ),
    body: L(
      14,
      '......1111111112......',
      '.....113114411312.....',
      '.....1.13144132.2.....',
      '.....3.13311332.3.....',
      '.....1.11111112.2.....',
      '.....1.33333333.2.....',
      '.......11311312.......',
      '.......11311312.......',
      '.......132..132.......',
      '.......132..132.......',
      '.......132..132.......',
      '.......112..112.......',
      '......3333..3333......',
    ),
    sleeve: '1',
    sleeveShade: '2',
    pants: '1',
    pantsShade: '2',
  },
};

export const FILM_ACCESSORIES: Readonly<Record<string, Accessory>> = {
  // Sabun batang pink di tangan kanan.
  'soap-bar-fight-club': {
    hand: 'handR',
    x0: 2,
    colors: { 1: '#E58FAA', 2: '#B4607E', 3: '#F7CAD7' },
    layer: L(18, '311', '112', '122'),
  },
  // Kacamata besar bingkai tebal coklat tua.
  'olive-glasses-little-miss-sunshine': {
    colors: { 1: '#3A2A22', 2: '#BFD7E0' },
    layer: L(7, '......1111..1111......', '......12.1111.21......', '......1..1..1..1......', '......1111..1111......'),
  },
  // Tiara emas bintang merah.
  'wonder-tiara-justice-league': {
    colors: { 1: '#E2B43A', 2: '#A97F1F', 3: '#C8202E' },
    layer: L(4, '..........11..........', '.........1331.........', '......1111111112......'),
  },
};
