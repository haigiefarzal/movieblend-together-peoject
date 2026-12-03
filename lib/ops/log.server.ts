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
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/\?[^\s"']*/g, '?<query>')
    .replace(/[A-Za-z0-9_-]{32,}(\.[A-Za-z0-9_-]+){0,2}/g, '<token>')
    .slice(0, 300);
}

function write(level: 'error' | 'warn', source: string, error: unknown, ctx: LogContext) {
  const message = scrubMessage(error);
  const line = JSON.stringify({ level, source, message, ...ctx });
  if (level === 'error') console.error(line);
  else console.warn(line);
  defer(async () => {
    await createAdminClient()
      .from('ops_events')
      .insert({ level, source: source.slice(0, 100), message, status: ctx.status ?? null, code: ctx.code?.slice(0, 100) ?? null, digest: ctx.digest?.slice(0, 100) ?? null });
  });
}

/** Error server: ke log Vercel + tabel ops_events (buat /api/ops/summary & alert). */
export function logError(source: string, error: unknown, ctx: LogContext = {}) {
  write('error', source, error, ctx);
}

export function logWarn(source: string, error: unknown, ctx: LogContext = {}) {
  write('warn', source, error, ctx);
}
