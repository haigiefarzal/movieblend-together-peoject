/**
 * Lengkapi data film di Supabase (sutradara, negara, keyword, studio) buat semua film yang belum.
 *   pnpm films:enrich   (butuh NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, TMDB_READ_TOKEN di .env.local)
 * Biasanya nggak perlu: server ngelengkapin otomatis waktu blend dihitung.
 */
import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../lib/supabase/database.types';
import { enrichMissing } from '../lib/tmdb/enrich';
import { tmdbFromEnv } from './lib-profile';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error('Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local');
  process.exit(2);
}
const db = createClient<Database>(url, key, { auth: { persistSession: false } });
const { data, error } = await db.from('films').select('tmdb_id').is('enriched_at', null).limit(5000);
if (error) throw error;
const ids = (data ?? []).map((r) => r.tmdb_id);
console.log(`${ids.length} film belum lengkap`);
const result = await enrichMissing(ids, {
  tmdb: tmdbFromEnv(),
  missing: async (want) => want,
  save: async (rows) => {
    const { error: saveError } = await db.from('films').upsert(rows, { onConflict: 'tmdb_id' });
    if (saveError) throw saveError;
  },
});
console.log(`Dilengkapi ${result.enriched}, gagal ${result.failed.length}`, result.failed.length ? result.failed : '');
