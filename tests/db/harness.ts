import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const root = join(import.meta.dirname, '..', '..');

/** Reset database tes: hapus schema, pasang shim Supabase, jalankan semua migration berurutan. */
export async function resetDatabase(client: pg.Client) {
  await client.query('drop schema if exists public cascade; drop schema if exists auth cascade; drop schema if exists storage cascade; drop schema if exists realtime cascade; create schema public;');
  await client.query(readFileSync(join(import.meta.dirname, 'supabase-shim.sql'), 'utf8'));
  const dir = join(root, 'supabase', 'migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await client.query(readFileSync(join(dir, file), 'utf8'));
  }
}

type Role = 'anon' | 'authenticated' | 'service_role';

/**
 * Jalanin query sebagai role API Supabase (opsional dengan user id), di dalam transaksi yang di-rollback.
 * Error dari Postgres dikembalikan, bukan dilempar, biar test bisa ngecek penolakan.
 */
export async function as<T>(
  client: pg.Client,
  role: Role,
  userId: string | null,
  fn: (q: (sql: string, params?: unknown[]) => Promise<pg.QueryResult>) => Promise<T>,
  options: { commit?: boolean } = {},
): Promise<T> {
  await client.query('begin');
  let ok = false;
  try {
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(userId ? { sub: userId, role } : { role }),
    ]);
    const result = await fn((sql, params) => client.query(sql, params));
    ok = true;
    return result;
  } finally {
    // Default rollback (test nggak saling ganggu); commit buat langkah yang harus nempel (mis. webhook).
    await client.query(options.commit && ok ? 'commit' : 'rollback');
  }
}

/** Jalanin satu statement dan kembalikan kode error Postgres-nya (null kalau sukses). */
export async function errorCode(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  }
}
