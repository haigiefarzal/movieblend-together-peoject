import { z } from 'zod';

/**
 * Cloudflare Turnstile (captcha tanpa teka-teki). Widget di browser ngasih token sekali pakai;
 * server ngecek ke Cloudflare. Login pakai captcha bawaan Supabase Auth (token diteruskan ke signInWithOtp);
 * file ini buat aksi lain (bikin undangan, nanti chat & lapor di Lobi).
 */
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export { TURNSTILE_HEADER, type TurnstileAction } from './turnstile-names';
import type { TurnstileAction } from './turnstile-names';

const siteverify = z.object({
  success: z.boolean(),
  action: z.string().optional(),
  hostname: z.string().optional(),
  'error-codes': z.array(z.string()).optional(),
});

/** Secret uji resmi Cloudflare (selalu lolos / selalu gagal). Nggak boleh dipakai di produksi. */
const TEST_SECRET = /^[123]x0{20,}AA$/;

export type TurnstileResult =
  | { ok: true; skipped?: true }
  | {
      ok: false;
      error: 'captcha_missing' | 'captcha_failed' | 'captcha_unconfigured';
      /**
       * Alasan buat log server (bukan buat client): kode `error-codes` Cloudflare (mis. `invalid-input-secret`,
       * `timeout-or-duplicate`), atau action/hostname yang beda. Nggak pernah berisi secret atau token.
       */
      reason: string;
    };

/** Potong & bersihin nilai dari Cloudflare sebelum masuk log. */
const clean = (value: string | undefined) => (value ? value.replace(/[^\w.:-]/g, '').slice(0, 60) : 'none');

export interface TurnstileOptions {
  action: TurnstileAction;
  ip?: string;
  secret: string | undefined;
  /** Produksi: secret wajib ada (fail-closed) dan secret uji ditolak. */
  production: boolean;
  /** Hostname yang sah (dari URL situs). Kosong = nggak dicek. */
  hostnames: readonly string[];
  fetchImpl?: typeof fetch;
}

export async function verifyTurnstile(token: string | null | undefined, options: TurnstileOptions): Promise<TurnstileResult> {
  const { secret, production, fetchImpl = fetch } = options;
  if (!secret) return production ? { ok: false, error: 'captcha_unconfigured', reason: 'no-secret' } : { ok: true, skipped: true };
  const testSecret = TEST_SECRET.test(secret);
  if (testSecret && production) return { ok: false, error: 'captcha_unconfigured', reason: 'test-secret' };
  if (!token) return { ok: false, error: 'captcha_missing', reason: 'no-token' };
  if (token.length > 2048) return { ok: false, error: 'captcha_missing', reason: 'token-too-long' };

  const form = new URLSearchParams({ secret, response: token });
  if (options.ip && options.ip !== 'unknown') form.set('remoteip', options.ip);
  let data: z.infer<typeof siteverify>;
  try {
    const res = await fetchImpl(TURNSTILE_VERIFY_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(5_000) });
    data = siteverify.parse(await res.json());
  } catch {
    return { ok: false, error: 'captcha_failed', reason: 'unreachable' };
  }
  if (!data.success) {
    const codes = (data['error-codes'] ?? []).map(clean).join(',') || 'unknown';
    return { ok: false, error: 'captcha_failed', reason: `siteverify:${codes}` };
  }
  // Secret uji nggak ngasih action/hostname asli: cuma boleh di dev/staging.
  if (testSecret) return { ok: true };
  if (data.action !== options.action) return { ok: false, error: 'captcha_failed', reason: `action:${clean(data.action)}` };
  if (options.hostnames.length && !options.hostnames.includes(data.hostname ?? '')) {
    return { ok: false, error: 'captcha_failed', reason: `hostname:${clean(data.hostname)}` };
  }
  return { ok: true };
}
