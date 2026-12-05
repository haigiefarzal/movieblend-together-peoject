import 'server-only';
import { computeBlend } from '@/lib/engine/blend';
import { serverEnv } from '@/lib/env.server';
import { logError } from '@/lib/ops/log.server';
import { buildShelves } from '@/lib/recs/build';
import { profileRegion } from '@/lib/recs/regions';
import { createTmdbClient } from '@/lib/tmdb/client';
import { enrichFilms, loadCatalog } from '@/lib/tmdb/details.server';
import type { BlendComputer } from './types';

/**
 * Batas waktu ngelengkapin film sebelum skor dihitung pas "Setuju". Lewat itu skor dihitung dari data yang ada
 * (film yang belum lengkap tetap kehitung dari rating + genre), daripada fungsi 60 detik timeout dan blend nggak jadi.
 */
const SCORE_ENRICH_MS = 15_000;

/** Hitung skor (A2) dan rak (A3) dari data dua anggota. Film dilengkapi dulu dari TMDB (cache di tabel films). */
export function supabaseBlendComputer(): BlendComputer {
  return {
    async score(a, b, relationship) {
      const ids = [...a.profile.watches, ...b.profile.watches].map((w) => w.tmdbId);
      try {
        await enrichFilms(ids, { deadlineMs: SCORE_ENRICH_MS });
      } catch (error) {
        // TMDB / simpan katalog gagal: skor tetap dihitung dari yang ada (aturan A4: blend tetap jadi).
        logError('blend.enrich', error);
      }
      return computeBlend(a.profile, b.profile, await loadCatalog(ids), relationship);
    },
    async shelves(a, b, result) {
      const ids = [...a.profile.watches, ...b.profile.watches].map((w) => w.tmdbId);
      const catalog = await loadCatalog(ids);
      return buildShelves(
        {
          a: a.profile,
          b: b.profile,
          names: { a: a.username ?? '', b: b.username ?? '' },
          regions: { a: profileRegion(a.region, a.locale), b: profileRegion(b.region, b.locale) },
          confidence: result.confidence,
          today: new Date().toISOString().slice(0, 10),
        },
        {
          tmdb: createTmdbClient({ token: serverEnv('TMDB_READ_TOKEN') }),
          catalog,
          enrich: async (more) => {
            await enrichFilms(more);
            for (const [id, f] of await loadCatalog(more)) catalog.set(id, f);
          },
        },
      );
    },
  };
}
