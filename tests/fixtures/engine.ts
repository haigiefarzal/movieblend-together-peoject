import type { EngineProfile, EngineWatch, FilmCatalog, FilmFeatures } from '@/lib/engine/types';
import { TMDB_GENRES } from '@/lib/tmdb/genres';

/**
 * Generator profil sintetis ber-seed buat test mesin skor (bukan data siapa pun).
 * Katalog film acak + user dengan selera genre/sutradara sendiri; rating ikut kecocokan selera + noise.
 */

export function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const GENRES = Object.keys(TMDB_GENRES).map(Number);
const LANGS = ['en', 'en', 'en', 'en', 'en', 'ja', 'ko', 'fr', 'es', 'id', 'zh', 'de', 'it'];
const COUNTRY: Record<string, string> = { en: 'US', ja: 'JP', ko: 'KR', fr: 'FR', es: 'ES', id: 'ID', zh: 'CN', de: 'DE', it: 'IT' };

export function syntheticCatalog(seed = 1, size = 800): Map<number, FilmFeatures> {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)] as T;
  const directorGenres = Array.from({ length: 200 }, () => [pick(GENRES), pick(GENRES)]);
  const films = new Map<number, FilmFeatures>();
  for (let i = 0; i < size; i++) {
    const director = Math.floor(r() * 200);
    const dg = directorGenres[director] as number[];
    const genres = new Set<number>([r() < 0.7 ? (dg[0] as number) : pick(GENRES)]);
    if (r() < 0.6) genres.add(r() < 0.5 ? (dg[1] as number) : pick(GENRES));
    const lang = pick(LANGS);
    const id = 1000 + i;
    films.set(id, {
      tmdbId: id,
      title: `Film ${id}`,
      year: 1950 + Math.floor(Math.pow(r(), 0.5) * 76),
      genreIds: [...genres],
      directorIds: [director + 1],
      directorNames: [`Director ${director + 1}`],
      countryCodes: [COUNTRY[lang] ?? 'US'],
      keywordIds: Array.from({ length: Math.floor(r() * 8) }, () => 1 + Math.floor(r() * 400)),
      companyIds: [1 + Math.floor(r() * 120)],
      language: lang,
      voteCount: Math.round(Math.exp(3 + r() * 7.5)), // ~20 .. ~36k
      voteAverage: 5 + r() * 3.5,
      posterPath: `/p${id}.jpg`,
    });
  }
  return films;
}

export interface Taste {
  genres: Map<number, number>;
  directors: Set<number>;
}

export function randomTaste(seed: number): Taste {
  const r = rng(seed);
  const genres = new Map<number, number>();
  for (const g of GENRES) genres.set(g, Math.pow(r(), 3));
  const directors = new Set<number>(Array.from({ length: 8 }, () => 1 + Math.floor(r() * 200)));
  return { genres, directors };
}

/** Campur dua selera: t = 0 -> a, 1 -> b. */
export function blendTaste(a: Taste, b: Taste, t: number): Taste {
  const genres = new Map<number, number>();
  for (const g of GENRES) genres.set(g, (1 - t) * (a.genres.get(g) ?? 0) + t * (b.genres.get(g) ?? 0));
  return { genres, directors: new Set([...a.directors].filter(() => t < 0.5).concat([...b.directors].filter(() => t >= 0.5))) };
}

function affinity(film: FilmFeatures, taste: Taste): number {
  const g = film.genreIds.reduce((s, id) => s + (taste.genres.get(id) ?? 0), 0) / film.genreIds.length;
  return g + (film.directorIds.some((d) => taste.directors.has(d)) ? 0.6 : 0);
}

export function syntheticUser(
  seed: number,
  catalog: FilmCatalog,
  taste: Taste,
  opts: { size?: number; noise?: number; ratedShare?: number } = {},
): EngineProfile {
  const r = rng(seed);
  const size = opts.size ?? 150;
  const noise = opts.noise ?? 0.6;
  const scored = [...catalog.values()].map((f) => ({
    f,
    a: affinity(f, taste),
    key: Math.pow(r(), 1 / (0.05 + affinity(f, taste) + Math.log10(1 + (f.voteCount ?? 0)) / 4)),
  }));
  scored.sort((x, y) => y.key - x.key); // weighted sampling tanpa pengembalian
  const chosen = scored.slice(0, size);
  const mean = chosen.reduce((s, x) => s + x.a, 0) / chosen.length;
  const watches: EngineWatch[] = chosen.map(({ f, a }) => {
    const raw = 3.2 + 2.2 * (a - mean) + (r() - 0.5) * 2 * noise;
    const rating = Math.min(5, Math.max(0.5, Math.round(raw * 2) / 2));
    const rated = r() < (opts.ratedShare ?? 0.85);
    const day = 1 + Math.floor(r() * 700);
    const date = new Date(Date.UTC(2024, 0, day)).toISOString().slice(0, 10);
    return { tmdbId: f.tmdbId, rating: rated ? rating : undefined, liked: rated && rating >= 4.5 && r() < 0.5, watchedOn: date, title: f.title };
  });
  return { watches, source: 'zip' };
}
