import 'server-only';
import { z } from 'zod';

/** Env rahasia. File ini `server-only`: kalau ke-import dari client component, build gagal. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  TMDB_READ_TOKEN: z.string().min(1),
});

export type ServerEnv = z.infer<typeof serverSchema>;

export function serverEnv<K extends keyof ServerEnv>(key: K): ServerEnv[K] {
  const result = serverSchema.shape[key].safeParse(process.env[key]);
  if (!result.success) throw new Error(`Env ${key} belum diisi (lihat .env.example)`);
  return result.data as ServerEnv[K];
}
