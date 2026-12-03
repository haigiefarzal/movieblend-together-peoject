import { blendTaste, randomTaste, syntheticCatalog, syntheticUser } from './engine';

/** 3 pasangan contoh buat snapshot mesin skor (data sintetis, bukan orang beneran). */
export const PAIR_CATALOG = syntheticCatalog(42);

const taste = randomTaste(4242);

export const PAIRS = {
  /** Kembar selera: satu selera, dua sampel tontonan beda. */
  twins: {
    a: syntheticUser(1, PAIR_CATALOG, taste, { size: 180 }),
    b: syntheticUser(2, PAIR_CATALOG, taste, { size: 160 }),
  },
  /** Teman: selera 75% sama. */
  friends: {
    a: syntheticUser(3, PAIR_CATALOG, taste, { size: 150 }),
    b: syntheticUser(4, PAIR_CATALOG, blendTaste(taste, randomTaste(77), 0.25), { size: 120 }),
  },
  /** Orang asing: selera acak masing-masing. */
  strangers: {
    a: syntheticUser(5, PAIR_CATALOG, randomTaste(11), { size: 140 }),
    b: syntheticUser(6, PAIR_CATALOG, randomTaste(99), { size: 90 }),
  },
} as const;
