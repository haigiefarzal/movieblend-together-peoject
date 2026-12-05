import 'server-only';
import type { User } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import type { z } from 'zod';
import { publicEnv } from '@/lib/env';
import { isPaused, isProduction, type Pausable } from '@/lib/flags.server';
import { logError, logWarn } from '@/lib/ops/log.server';
import { clientIp } from '@/lib/security/ip';
import { LIMITS, type LimitName } from '@/lib/security/limits';
import { allowedOrigins, isSameOrigin } from '@/lib/security/origin';
import { hitLimit, retryAfterSeconds } from '@/lib/security/rate-limit.server';
import { TURNSTILE_HEADER, verifyTurnstile, type TurnstileAction } from '@/lib/security/turnstile';
import { getUser } from '@/lib/supabase/server';
import { HttpError } from './errors';
import { fail, readJson } from './http';

/**
 * Satu pintu buat semua route API. Urutan cek (yang murah & anonim dulu):
 * kill switch -> Origin (CSRF) -> params -> rate limit per IP -> login -> rate limit per user -> Turnstile -> body (zod, batas byte)
 * -> handler. Error yang dilempar: HttpError = jawaban terencana; selain itu 503 + dicatat ke ops_events.
 * Tes struktural (tests/unit/api-routes.test.ts) mastiin semua route lewat sini.
 */
type AuthMode = 'user' | 'optional' | 'public';
type Out<S> = S extends z.ZodType ? z.output<S> : undefined;

export interface RouteOptions<A extends AuthMode, B extends z.ZodType | undefined, P extends z.ZodType | undefined> {
  /** Nama stabil buat log & metrik, mis. 'blends.create'. */
  name: string;
  /** user = wajib login; optional = boleh tanpa login (user null); public = nggak ngecek sesi sama sekali. */
  auth: A;
  /** Wajib: tiap route punya batas kirim. */
  limit: LimitName | readonly LimitName[];
  params?: P;
  body?: B;
  /** Batas body dalam byte (default 4 KB). */
  maxBytes?: number;
  turnstile?: TurnstileAction;
  pause?: Pausable;
  /** GET yang nggak boleh dipicu situs lain (navigasi lintas situs tetap bawa cookie Lax), mis. unduh data. */
  sameSiteOnly?: boolean;
}

export interface RouteContext<A extends AuthMode, B, P> {
  request: NextRequest;
  user: A extends 'user' ? User : User | null;
  body: Out<B>;
  params: Out<P>;
  ip: string;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function route<A extends AuthMode, B extends z.ZodType | undefined = undefined, P extends z.ZodType | undefined = undefined>(
  options: RouteOptions<A, B, P>,
  handler: (ctx: RouteContext<A, B, P>) => Response | Promise<Response>,
) {
  const limits = (typeof options.limit === 'string' ? [options.limit] : options.limit) as readonly LimitName[];

  return async function handle(request: NextRequest, segment: { params: Promise<unknown> }): Promise<Response> {
    try {
      if (options.pause && isPaused(options.pause)) return fail('paused', 503, undefined, { 'Retry-After': '300' });
      if (!SAFE_METHODS.has(request.method) && !isSameOrigin(request, allowedOrigins(request, publicEnv().NEXT_PUBLIC_SITE_URL))) {
        return fail('bad_origin', 403);
      }
      if (options.sameSiteOnly && request.headers.get('sec-fetch-site') === 'cross-site') return fail('bad_origin', 403);

      let params: unknown;
      if (options.params) {
        const parsed = options.params.safeParse(await segment.params);
        if (!parsed.success) return fail('not_found', 404);
        params = parsed.data;
      }

      const ip = clientIp(request.headers);
      const limited = await applyLimits(limits.filter((n) => LIMITS[n].by === 'ip'), ip);
      if (limited) return limited;

      const user = options.auth === 'public' ? null : await getUser();
      if (options.auth === 'user' && !user) return fail('unauthorized', 401);
      const userLimited = await applyLimits(limits.filter((n) => LIMITS[n].by === 'user'), user?.id ?? `ip:${ip}`);
      if (userLimited) return userLimited;

      if (options.turnstile) {
        const site = new URL(publicEnv().NEXT_PUBLIC_SITE_URL).hostname;
        const captcha = await verifyTurnstile(request.headers.get(TURNSTILE_HEADER), {
          action: options.turnstile,
          ip,
          secret: process.env.TURNSTILE_SECRET_KEY,
          production: isProduction(),
          hostnames: [site, new URL(request.url).hostname],
        });
        if (!captcha.ok) {
          // Salah setting deploy (fitur inti mati buat semua orang): harus kelihatan di ops/summary.
          if (captcha.error === 'captcha_unconfigured') logError(options.name, new Error('TURNSTILE_SECRET_KEY kosong/secret uji di produksi'), { status: 503 });
          // Alasan gagal (kode Cloudflare / action / hostname) cuma di log server, biar salah secret atau domain ketahuan.
          else logWarn(options.name, new Error(`turnstile ${captcha.reason}`), { status: 403, code: captcha.error });
          return fail(captcha.error, captcha.error === 'captcha_unconfigured' ? 503 : 403);
        }
      }

      let body: unknown;
      if (options.body) {
        const parsed = await readJson(request, options.body, options.maxBytes ?? 4096);
        if (!parsed.ok) return parsed.response;
        body = parsed.data;
      }

      const response = await handler({ request, user, body, params, ip } as RouteContext<A, B, P>);
      // Jawaban yang bergantung sesi jangan sampai ke-cache CDN/browser bareng.
      if (options.auth !== 'public' && !response.headers.has('cache-control')) {
        try {
          response.headers.set('Cache-Control', 'private, no-store');
        } catch {
          /* header immutable (redirect): biarin */
        }
      }
      return response;
    } catch (error) {
      if (error instanceof HttpError) return fail(error.code, error.status, error.extra);
      logError(options.name, error, { status: 503 });
      return fail('unavailable', 503);
    }
  };
}

async function applyLimits(names: readonly LimitName[], subject: string): Promise<Response | null> {
  for (const name of names) {
    const verdict = await hitLimit(name, subject);
    if (!verdict.allowed) {
      const retry = retryAfterSeconds(verdict);
      return fail('rate_limited', 429, { retryAfter: retry }, { 'Retry-After': String(retry) });
    }
  }
  return null;
}
