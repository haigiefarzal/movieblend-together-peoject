import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Hapus semua file di folder `<prefix>/` sebuah bucket, kecuali yang namanya ada di `keep`.
 * Dipakai buat PFP lama (bucket publik: foto lama jangan sampai tetap bisa dibuka) dan hapus akun.
 */
export async function removeFolder(db: SupabaseClient, bucket: string, prefix: string, keep: readonly string[] = []): Promise<number> {
  let removed = 0;
  for (;;) {
    const { data, error } = await db.storage.from(bucket).list(prefix, { limit: 100 });
    if (error) throw error;
    const targets = (data ?? []).filter((f) => !keep.includes(f.name)).map((f) => `${prefix}/${f.name}`);
    if (!targets.length) return removed;
    const { error: rmError } = await db.storage.from(bucket).remove(targets);
    if (rmError) throw rmError;
    removed += targets.length;
    if ((data ?? []).length < 100) return removed;
  }
}
