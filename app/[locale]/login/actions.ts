'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { routing } from '@/i18n/routing';
import { publicEnv } from '@/lib/env';
import { isPaused } from '@/lib/flags.server';
import { logWarn } from '@/lib/ops/log.server';
import { clientIp } from '@/lib/security/ip';
import { hitLimit, peekLimit, retryAfterSeconds } from '@/lib/security/rate-limit.server';
import { TURNSTILE_FIELD } from '@/lib/security/turnstile-names';
import { createClient } from '@/lib/supabase/server';
import { appNextPath } from '@/lib/next-path';

export type MagicLinkState = {
  status: 'idle' | 'sent' | 'invalid' | 'error' | 'captcha' | 'limited' | 'paused';
  /** Menit sampai boleh coba lagi (status `limited`). */
  retryMinutes?: number;
};

const locale = z.enum(routing.locales);

const schema = z.object({
  email: z.email().max(254),
  locale,
  captchaToken: z.string().min(1).max(4096).optional(),
});

/**
 * URL balik setelah login (email atau Google): /auth/confirm -> halaman asal (`next`, divalidasi) atau /<locale>/home.
 * (B tiruan/haigie, 4 Des: dulu selalu /<locale>, jadi habis login balik ke landing.)
 */
function confirmUrl(lang: string, next: unknown) {
  const url = new URL('/auth/confirm', publicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('next', appNextPath(next, lang));
  return url.toString();
}

/** Balik ke form login dengan pesan error, `next` tetap kebawa (kalau valid). */
function loginWithError(lang: string, error: 'limited' | 'oauth', next: unknown): string {
  const q = new URLSearchParams({ error });
  const target = appNextPath(next, lang);
  if (target !== `/${lang}/home`) q.set('next', target);
  return `/${lang}/login?${q}`;
}

const limited = (verdict: Parameters<typeof retryAfterSeconds>[0]): MagicLinkState => ({
  status: 'limited',
  retryMinutes: Math.max(1, Math.ceil(retryAfterSeconds(verdict) / 60)),
});

/**
 * Kirim magic link.
 * - Rate limit per IP (longgar, CGNAT) + per email (ketat), di atas batas bawaan Supabase Auth.
 * - Turnstile: token diteruskan ke Supabase Auth (captcha nyala di dashboard), jadi yang manggil
 *   `/auth/v1/otp` langsung pakai publishable key juga kena. Token nggak dicek di sini karena cuma sekali pakai.
 * - PAUSE_SIGNUPS: yang udah punya akun tetap bisa masuk; pesan sama buat semua email (nggak bocorin terdaftar/nggak).
 */
export async function sendMagicLink(_prev: MagicLinkState, formData: FormData): Promise<MagicLinkState> {
  const parsed = schema.safeParse({
    email: formData.get('email'),
    locale: formData.get('locale'),
    captchaToken: formData.get(TURNSTILE_FIELD) || undefined,
  });
  if (!parsed.success) return { status: 'invalid' };
  const { email, locale: lang, captchaToken } = parsed.data;

  const byIp = await hitLimit('login', clientIp(await headers()));
  if (!byIp.allowed) return limited(byIp);
  // Per email: cuma DICEK dulu, dihitung setelah Supabase nerima captcha-nya. Kalau dihitung duluan, orang bisa
  // ngunci login korban cukup pakai email korban + tanpa captcha (3x / 15 menit).
  const emailKey = email.trim().toLowerCase();
  const byEmail = await peekLimit('loginEmail', emailKey);
  if (!byEmail.allowed) return limited(byEmail);

  const paused = isPaused('signups');
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: confirmUrl(lang, formData.get('next')), shouldCreateUser: !paused, captchaToken },
  });
  if (error?.code === 'captcha_failed') return { status: 'captcha' };
  await hitLimit('loginEmail', emailKey);
  if (paused) return { status: 'paused' };
  if (error) {
    if (error.code === 'over_email_send_rate_limit' || error.status === 429) return { status: 'limited', retryMinutes: 15 };
    // Jangan bocorin apakah email terdaftar atau nggak: detail error cuma dicatat di server.
    logWarn('auth.otp', error, { status: error.status, code: error.code });
    return { status: 'error' };
  }
  return { status: 'sent' };
}

/**
 * Masuk pakai Google (OAuth PKCE lewat Supabase). Balik ke /auth/confirm (`code`).
 * Kill switch daftar baru buat Google ada di dashboard Supabase ("Allow new users to sign up"), lihat docs/launch.md.
 */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const lang = locale.catch(routing.defaultLocale).parse(formData.get('locale'));
  const verdict = await hitLimit('login', clientIp(await headers()));
  if (!verdict.allowed) redirect(loginWithError(lang, 'limited', formData.get('next')));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: confirmUrl(lang, formData.get('next')), skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    logWarn('auth.google', error ?? new Error('no_url'), { status: error?.status, code: error?.code });
    redirect(loginWithError(lang, 'oauth', formData.get('next')));
  }
  redirect(data.url);
}
