import 'server-only';
import { serverEnv } from '@/lib/env.server';
import { logError } from '@/lib/ops/log.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createTmdbClient } from '@/lib/tmdb/client';
import { mapLimit } from '@/lib/util/pool';
import { routing, type Locale } from '@/i18n/routing';
import type { FilmText } from './hydrate';

/** Judul + sinopsis per bahasa dari cache film_texts; yang belum ada diambil dari TMDB lalu disimpan. */
export async function filmTexts(ids: readonly number[], locale: string): Promise<Map<number, FilmText>> {
  const db = createAdminClient();
  const out = new Map<number, FilmText>();
  if (!ids.length) return out;
  const { data, error } = await db.from('film_texts').select('tmdb_id, title, overview').eq('locale', locale).in('tmdb_id', [...ids]);
  if (error) throw error;
  for (const row of data ?? []) out.set(row.tmdb_id, { title: row.title, overview: row.overview });

  const missing = ids.filter((id) => !out.has(id));
  if (missing.length) {
    // Client dibikin pas dipakai: token TMDB rusak/kosong = sinopsis kosong (judul tetap dari katalog), bukan hasil blend 503.
    let tmdb: ReturnType<typeof createTmdbClient> | undefined;
    const fetched = await mapLimit(missing, 6, async (id) => {
      try {
        tmdb ??= createTmdbClient({ token: serverEnv('TMDB_READ_TOKEN') });
        const d = await tmdb.movieDetails(id, locale);
        return { tmdb_id: id, locale, title: d.title.slice(0, 300), overview: d.overview ? d.overview.slice(0, 4000) : null };
      } catch {
        return null;
      }
    });
    const rows = fetched.filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length) {
      // Film rak udah ada di katalog (dilengkapi waktu rak dihitung), jadi FK aman.
      const saved = await db.from('film_texts').upsert(rows, { onConflict: 'tmdb_id,locale' });
      if (saved.error) logError('recs.filmTexts', saved.error);
      for (const r of rows) out.set(r.tmdb_id, { title: r.title, overview: r.overview });
    }
  }
  return out;
}

/**
 * Locale TMDB dari locale UI (cuma yang ada di i18n/routing.ts): "id" -> "id-ID"; selain itu en-US.
 * Sengaja whitelist: tiap locale baru = request detail TMDB + baris film_texts baru, jadi `?locale=zz-ZZ` acak
 * nggak boleh bisa dipakai buat ngabisin kuota TMDB.
 */
const TMDB_LOCALES: Record<Locale, string> = { en: 'en-US', id: 'id-ID' };

export function tmdbLocale(input: string | null | undefined): string {
  const ui = routing.locales.find((l) => l === input || TMDB_LOCALES[l] === input);
  return ui ? TMDB_LOCALES[ui] : 'en-US';
}
