/**
 * Muat profil Letterboxd buat skrip (kalibrasi, cek manual): ZIP lokal atau "rss:<username>".
 * Semua di memori; nggak nulis ke database. Data teman = data pribadi, simpan di luar repo.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseRss } from '../lib/import/rss';
import { parseZip } from '../lib/import/zip';
import type { EngineProfile, FilmFeatures } from '../lib/engine/types';
import { createTmdbClient, type TmdbClient } from '../lib/tmdb/client';
import { detailsToFilmRow, rowToFeatures } from '../lib/tmdb/details';
import { enrichMissing } from '../lib/tmdb/enrich';
import { matchFilms } from '../lib/tmdb/match';

export function tmdbFromEnv(): TmdbClient {
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) throw new Error('TMDB_READ_TOKEN belum diisi');
  return createTmdbClient({ token });
}

export async function loadProfile(spec: string, tmdb: TmdbClient, catalog: Map<number, FilmFeatures>): Promise<EngineProfile> {
  let profile: EngineProfile;
  if (spec.startsWith('rss:')) {
    const res = await fetch(`https://letterboxd.com/${encodeURIComponent(spec.slice(4))}/rss/`, {
      headers: { 'User-Agent': 'MovieBlend/0.1 (RSS reader)' },
    });
    if (!res.ok) throw new Error(`RSS ${spec}: HTTP ${res.status}`);
    const { watches } = parseRss(await res.text());
    profile = {
      source: 'rss',
      watches: watches.map((w) => ({ tmdbId: w.film.tmdbId, rating: w.rating, liked: w.liked, watchedOn: w.watchedOn, title: w.film.letterboxdTitle })),
    };
  } else {
    const { films } = await parseZip(readFileSync(spec.replace(/^~(?=\/)/, homedir())));
    const matches = await matchFilms(films, {
      search: (p) => tmdb.searchMovie(p),
      searchTv: (p) => tmdb.searchTv(p),
      alternativeTitles: (id) => tmdb.alternativeTitles(id),
    });
    profile = {
      source: 'zip',
      watches: films.flatMap((f, i) => {
        const m = matches[i];
        return m?.status === 'matched' ? [{ tmdbId: m.tmdbId, rating: f.rating, liked: f.liked, watchedOn: f.watchedOn, title: f.name }] : [];
      }),
    };
  }
  await enrichMissing(
    profile.watches.map((w) => w.tmdbId),
    {
      tmdb,
      missing: async (ids) => ids.filter((id) => !catalog.has(id)),
      save: async (rows) => {
        for (const row of rows) catalog.set(row.tmdb_id, rowToFeatures(row));
      },
    },
  );
  return { ...profile, watches: profile.watches.filter((w) => catalog.has(w.tmdbId)) };
}

export { detailsToFilmRow };
