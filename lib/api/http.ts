import { NextResponse } from 'next/server';
import type { z } from 'zod';

export type ApiError =
  | 'unauthorized'
  | 'invalid_json'
  | 'invalid_body'
  | 'too_large'
  | 'unavailable'
  | 'rate_limited'
  | 'bad_origin'
  | 'captcha_failed'
  | 'paused'
  | 'not_found'
  | (string & {});

export function fail(error: ApiError, status: number, extra?: Record<string, unknown>, headers?: HeadersInit) {
  return NextResponse.json({ error, ...extra }, { status, headers });
}

/**
 * Baca body mentah dengan batas BYTE (bukan karakter). Berhenti baca begitu lewat batas,
 * jadi body raksasa tanpa content-length (chunked) nggak sempat numpuk di memori.
 */
export async function readBody(request: Request, maxBytes: number): Promise<{ ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false }> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return { ok: false };
  if (!request.body) return { ok: true, bytes: new Uint8Array() };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return { ok: false };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

/** Body teks (UTF-8) dengan batas byte. */
export async function readText(request: Request, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false }> {
  const body = await readBody(request, maxBytes);
  return body.ok ? { ok: true, text: new TextDecoder().decode(body.bytes) } : body;
}

/** Body JSON dengan batas byte, lalu validasi zod. */
export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
  maxBytes: number,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: NextResponse }> {
  const body = await readText(request, maxBytes);
  if (!body.ok) return { ok: false, response: fail('too_large', 413) };
  let raw: unknown;
  try {
    raw = JSON.parse(body.text);
  } catch {
    return { ok: false, response: fail('invalid_json', 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: fail('invalid_body', 400, { issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path, code: i.code })) }),
    };
  }
  return { ok: true, data: parsed.data };
}
