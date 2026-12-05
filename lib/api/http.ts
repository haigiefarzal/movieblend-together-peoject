import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import type { z } from 'zod';
import { getUser } from '@/lib/supabase/server';

export type ApiError = 'unauthorized' | 'invalid_json' | 'invalid_body' | 'too_large' | 'unavailable' | (string & {});

export function fail(error: ApiError, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Baca body JSON dengan batas ukuran, lalu validasi zod. */
export async function readJson<S extends z.ZodType>(
  request: NextRequest,
  schema: S,
  maxBytes: number,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: NextResponse }> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return { ok: false, response: fail('too_large', 413) };
  const text = await request.text();
  if (text.length > maxBytes) return { ok: false, response: fail('too_large', 413) };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: fail('invalid_json', 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, response: fail('invalid_body', 400, { issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path, code: i.code })) }) };
  }
  return { ok: true, data: parsed.data };
}

/** User yang login, atau respons 401. */
export async function requireUser() {
  const user = await getUser();
  return user ? ({ ok: true, user } as const) : ({ ok: false, response: fail('unauthorized', 401) } as const);
}
