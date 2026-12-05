import 'server-only';
import { serverEnv } from '@/lib/env.server';
import type { FilmFeatures } from '@/lib/engine/types';
import { createAdminClient } from '@/lib/supabase/admin';
import { chunk } from '@/lib/util/pool';
import { createTmdbClient } from './client';
import { rowToFeatures } from './details';
import { enrichMissing } from './enrich';

const FILM_COLUMNS =
  'tmdb_id, title, year, original_language, poster_path, vote_count, vote_average, runtime, genre_ids, director_ids, director_names, country_codes, keyword_ids, company_ids, collection_id, enriched_at';

/**
 * Lengkapi film di katalog (service role: tabel films cuma boleh ditulis server).
 * `deadlineMs`: berhenti ngambil film baru setelah sekian ms (yang udah keambil tetap disimpan).
 */
export async function enrichFilms(ids: readonly number[], opts: { deadlineMs?: number } = {}) {
  const db = createAdminClient();
  // Client TMDB baru dibikin kalau memang ada film yang belum lengkap. Token kosong/TMDB mati = film itu masuk
  // `failed` (skor tetap dihitung dari data yang ada), bukan bikin "Setuju" gagal.
  let client: ReturnType<typeof createTmdbClient> | undefined;
  const tmdb = { movieDetails: (id: number) => (client ??= createTmdbClient({ token: serverEnv('TMDB_READ_TOKEN') })).movieDetails(id) };
  return enrichMissing(ids, {
    tmdb,
    deadline: opts.deadlineMs === undefined ? undefined : Date.now() + opts.deadlineMs,
    // Belum lengkap = belum ada di katalog (mis. kandidat rak dari TMDB) ATAU enriched_at masih kosong.
    missing: async (want) => {
      const done = new Set<number>();
      for (const part of chunk(want, 500)) {
        const { data, error } = await db.from('films').select('tmdb_id').in('tmdb_id', part).not('enriched_at', 'is', null);
        if (error) throw error;
        for (const r of data ?? []) done.add(r.tmdb_id);
      }
      return want.filter((id) => !done.has(id));
    },
    save: async (rows) => {
      const { error } = await db.from('films').upsert(rows, { onConflict: 'tmdb_id' });
      if (error) throw error;
    },
  });
}

/** Ambil katalog film (data publik) buat mesin skor & rak. */
export async function loadCatalog(ids: readonly number[]): Promise<Map<number, FilmFeatures>> {
  const db = createAdminClient();
  const out = new Map<number, FilmFeatures>();
  for (const part of chunk([...new Set(ids)], 500)) {
    const { data, error } = await db.from('films').select(FILM_COLUMNS).in('tmdb_id', part);
    if (error) throw error;
    for (const row of data ?? []) out.set(row.tmdb_id, rowToFeatures(row));
  }
  return out;
}
