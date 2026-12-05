import 'server-only';
import { logError } from '@/lib/ops/log.server';
import { safeSignature, sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { chunk } from '@/lib/util/pool';

/**
 * "Juga nonton": orang lain yang nonton film yang sama, TANPA blend dulu. Syarat & privasinya ada di database
 * (migration 20261217000000_film_social.sql): cuma yang milih Rak Film "Semua orang", 18+, terverifikasi; blokir dua
 * arah disaring; penonton wajib 18+ + terverifikasi (dan udah nonton filmnya, buat Juga nonton), selain itu kosong. Yang
 * keluar cuma identitas publik + jumlah film sama, bukan rating. Rate limit `filmSocial` per akun: kena batas = kosong.
 *
 * Fitur sampingan: kalau gagal (mis. migration belum jalan), hasilnya kosong + dicatat, halaman tetap jalan.
 */

export interface FilmPerson {
  username: string;
  signatureColor: string | null;
  loadout: PublicLoadout;
}

export interface SharedFilm {
  tmdbId: number;
  title: string;
  year: number | null;
  posterPath: string;
}

export interface TasteNeighbor extends FilmPerson {
  /** Jumlah film yang sama-sama ditonton. */
  shared: number;
  /** Contoh film yang sama (maks 3, yang ada posternya; urut rating penonton sendiri). */
  films: SharedFilm[];
}

const person = (r: { username: string; signature_color: string | null; loadout: unknown }, prefix: string): FilmPerson => ({
  username: r.username,
  signatureColor: safeSignature(r.signature_color),
  loadout: sanitizeLoadout(r.loadout, prefix),
});

/** Siapa lagi yang nonton satu film. `total` = semua yang lolos syarat (bisa lebih dari yang ditampilkan). */
export async function alsoWatched(viewerId: string, tmdbId: number, limit = 12): Promise<{ people: FilmPerson[]; total: number }> {
  try {
    if (!(await hitLimit('filmSocial', viewerId)).allowed) return { people: [], total: 0 };
    const { data, error } = await createAdminClient().rpc('film_also_watched', { p_viewer: viewerId, p_tmdb_id: tmdbId, p_limit: limit });
    if (error) throw error;
    const rows = data ?? [];
    const prefix = pfpPrefix();
    return { people: rows.map((r) => person(r, prefix)), total: Number(rows[0]?.total ?? 0) };
  } catch (e) {
    logError('films.alsoWatched', e);
    return { people: [], total: 0 };
  }
}

/** Orang dengan film sama terbanyak (Beranda). */
export async function tasteNeighbors(viewerId: string, limit = 6): Promise<TasteNeighbor[]> {
  try {
    if (!(await hitLimit('filmSocial', viewerId)).allowed) return [];
    const db = createAdminClient();
    const { data, error } = await db.rpc('film_taste_neighbors', { p_viewer: viewerId, p_limit: limit });
    if (error) throw error;
    const rows = data ?? [];
    const ids = [...new Set(rows.flatMap((r) => r.films ?? []))];
    const posters = new Map<number, SharedFilm>();
    for (const part of chunk(ids, 500)) {
      const { data: films, error: filmError } = await db.from('films').select('tmdb_id, title, year, poster_path').in('tmdb_id', part);
      if (filmError) throw filmError;
      for (const f of films ?? []) if (f.poster_path) posters.set(f.tmdb_id, { tmdbId: f.tmdb_id, title: f.title, year: f.year, posterPath: f.poster_path });
    }
    const prefix = pfpPrefix();
    return rows.map((r) => ({
      ...person(r, prefix),
      shared: Number(r.shared),
      films: (r.films ?? [])
        .map((id) => posters.get(id))
        .filter((f): f is SharedFilm => Boolean(f))
        .slice(0, 3),
    }));
  } catch (e) {
    logError('films.tasteNeighbors', e);
    return [];
  }
}
