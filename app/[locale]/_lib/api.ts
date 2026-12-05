/**
 * Panggil API sendiri dari client component. Semua route A balik `{ error: <kode> }` kalau gagal; pesannya
 * diambil dari messages `error.<kode>` (fallback `error.unavailable`).
 */
export type ApiResult<T> = { ok: true; data: T; status: number } | { ok: false; code: string; status: number; retryAfter?: number; body?: unknown };

export const KNOWN_ERRORS = new Set([
  'unauthorized', 'invalid_json', 'invalid_body', 'too_large', 'unavailable', 'rate_limited', 'bad_origin', 'captcha_missing',
  'captcha_failed', 'captcha_unconfigured', 'paused', 'not_found', 'expired', 'already_used', 'own_invite', 'needs_letterboxd',
  'inviter_needs_letterboxd', 'too_many_invites', 'not_member', 'needs_verification', 'invalid_username', 'no_claim',
  'claim_expired', 'too_many_attempts', 'code_not_found', 'not_image', 'too_many_pixels', 'not_owned', 'item_not_found',
  'wrong_slot', 'billing_disabled', 'already_owned', 'invalid_signature', 'too_many_watches',
  // Lobi (A7)
  'age_already_set', 'too_young', 'lobby_disabled', 'age_required', 'lobby_closed', 'room_not_found', 'room_full',
  'session_expired', 'not_in_lobby', 'muted', 'adults_only', 'chat_closed', 'too_many_requests', 'invalid_target',
]);

export function errorKey(code: string): `error.${string}` {
  return `error.${KNOWN_ERRORS.has(code) ? code : 'unavailable'}`;
}

export async function api<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {},
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: { ...(init.body !== undefined && !(init.body instanceof FormData) ? { 'content-type': 'application/json' } : null), ...init.headers },
      body: init.body === undefined ? undefined : init.body instanceof FormData ? init.body : JSON.stringify(init.body),
      credentials: 'same-origin',
      signal: init.signal,
    });
    if (res.status === 204) return { ok: true, data: undefined as T, status: 204 };
    const json = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T, status: res.status };
    const retry = Number(res.headers.get('retry-after'));
    return {
      ok: false,
      code: typeof json?.error === 'string' ? json.error : res.status === 401 ? 'unauthorized' : 'unavailable',
      status: res.status,
      retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined,
      body: json,
    };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    return { ok: false, code: 'unavailable', status: 0 };
  }
}
