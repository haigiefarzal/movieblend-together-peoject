import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from '@/lib/env';
import { appNextPath, localeOfPath } from '@/lib/next-path';
import { allowedOrigins, isSameOriginForm } from '@/lib/security/origin';
import { createClient } from '@/lib/supabase/server';

const OTP_TYPES = new Set<EmailOtpType>(['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change']);
const TOKEN_HASH = /^[A-Za-z0-9_-]{1,512}$/;

/** `next` dinormalisasi + wajib prefix locale (sama dengan form login), default /<locale>/home. (B tiruan/haigie, review B-1.) */
function target(rawNext: string | null) {
  const lang = localeOfPath(rawNext ?? '');
  return { lang, next: appNextPath(rawNext, lang) };
}

/** Berhasil → tujuan; gagal → login locale yang sama bawa `next` (dulu `${next}/login`, 404; fix B tiruan/haigie, 4 Des). */
function finish(ok: boolean, reason: 'link' | 'oauth', { lang, next }: ReturnType<typeof target>, origin: string) {
  if (ok) return NextResponse.redirect(new URL(next, origin), { status: 303 });
  const url = new URL(`/${lang}/login`, origin);
  url.searchParams.set('error', reason);
  if (next !== `/${lang}/home`) url.searchParams.set('next', next);
  return NextResponse.redirect(url, { status: 303 });
}

/**
 * Tujuan link di email login + balikan Google.
 * - token_hash + type (template email kustom, jalan walau dibuka di browser lain): **nggak langsung dipakai**. Pemindai link
 *   email (Outlook Safe Links, gateway kantor) buka link duluan pakai GET, token kepakai, orangnya dapet "link kedaluwarsa".
 *   Jadi dioper ke halaman "Lanjut masuk" (`/<locale>/login/continue`, B) yang POST balik ke sini. (Review launch 5 Des.)
 * - code: balikan Google (PKCE, browser yang sama), langsung ditukar.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const dest = target(searchParams.get('next'));
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const code = searchParams.get('code');

  if (tokenHash && type && OTP_TYPES.has(type) && TOKEN_HASH.test(tokenHash)) {
    const page = new URL(`/${dest.lang}/login/continue`, origin);
    page.searchParams.set('token_hash', tokenHash);
    page.searchParams.set('type', type);
    if (dest.next !== `/${dest.lang}/home`) page.searchParams.set('next', dest.next);
    return NextResponse.redirect(page, { status: 303 });
  }

  let ok = false;
  if (code) ok = !(await (await createClient()).auth.exchangeCodeForSession(code)).error;
  // Google balik dengan ?error=... (mis. user batal) -> pesan "Google gagal"; selain itu link email kedaluwarsa/dipakai.
  return finish(ok, searchParams.has('error') && !code && !tokenHash ? 'oauth' : 'link', dest, origin);
}

/**
 * Tombol "Lanjut masuk" (form POST dari halaman continue). Cuma dari situs sendiri: form dari situs lain ditolak, jadi
 * situs jahat nggak bisa nge-POST token_hash akun penyerang buat masukin korban ke akun itu (login CSRF).
 */
export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;
  if (!isSameOriginForm(request, allowedOrigins(request, publicEnv().NEXT_PUBLIC_SITE_URL))) {
    return new NextResponse(null, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const field = (name: string) => {
    const v = form?.get(name);
    return typeof v === 'string' ? v : null;
  };
  const dest = target(field('next'));
  const tokenHash = field('token_hash');
  const type = field('type') as EmailOtpType | null;
  let ok = false;
  if (tokenHash && TOKEN_HASH.test(tokenHash) && type && OTP_TYPES.has(type)) {
    ok = !(await (await createClient()).auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }
  return finish(ok, 'link', dest, origin);
}
