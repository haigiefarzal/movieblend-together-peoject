import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { defer } from './defer';

export interface LogContext {
  status?: number;
  code?: string;
  digest?: string;
}

/** Pesan error yang aman disimpan: tanpa token panjang (undangan, JWT), email, atau query string. Maks 300 karakter. */
export function scrubMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'object' && error && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);
  return raw
    // Detail constraint Postgres nyebut nilai baris (mis. `Key (lower(username))=(ayu)`): buang nilainya.
    .replace(/\)=\([^)]*\)/g, ')=(<value>)')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/\?[^\s"']*/g, '?<query>')
    .replace(/[A-Za-z0-9_-]{32,}(\.[A-Za-z0-9_-]+){0,2}/g, '<token>')
    .slice(0, 300);
}

function print(level: 'error' | 'warn', source: string, message: string, ctx: LogContext) {
  const line = JSON.stringify({ level, source, message, ...ctx });
  if (level === 'error') console.error(line);
  else console.warn(line);
}

async function persist(level: 'error' | 'warn', source: string, message: string, ctx: LogContext) {
  // supabase-js nggak melempar: cek `error` biar log yang gagal kesimpan kelihatan di log Vercel.
  const { error } = await createAdminClient()
    .from('ops_events')
    .insert({ level, source: source.slice(0, 100), message, status: ctx.status ?? null, code: ctx.code?.slice(0, 100) ?? null, digest: ctx.digest?.slice(0, 100) ?? null });
  if (error) throw new Error(`ops_events insert: ${error.code ?? ''} ${error.message}`);
}

function write(level: 'error' | 'warn', source: string, error: unknown, ctx: LogContext) {
  const message = scrubMessage(error);
  print(level, source, message, ctx);
  defer(() => persist(level, source, message, ctx));
}

/** Error server: ke log Vercel + tabel ops_events (buat /api/ops/summary & alert). */
export function logError(source: string, error: unknown, ctx: LogContext = {}) {
  write('error', source, error, ctx);
}

export function logWarn(source: string, error: unknown, ctx: LogContext = {}) {
  write('warn', source, error, ctx);
}

/**
 * Versi yang ditunggu sampai kesimpan (buat instrumentation.ts `onRequestError`: di sana `after()` nggak tersedia
 * dan Next minta kerja async di-await). Nggak pernah melempar.
 */
export async function recordError(source: string, error: unknown, ctx: LogContext = {}): Promise<void> {
  const message = scrubMessage(error);
  print('error', source, message, ctx);
  try {
    await persist('error', source, message, ctx);
  } catch {
    // Database mati: cukup log Vercel di atas.
  }
}
