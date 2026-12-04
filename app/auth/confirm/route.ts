import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { appNextPath, localeOfPath } from '@/lib/next-path';
import { createClient } from '@/lib/supabase/server';

const OTP_TYPES = new Set<EmailOtpType>(['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change']);

/**
 * Tujuan link di email magic link.
 * - token_hash + type: template email kustom (disarankan; jalan walau link dibuka di browser lain).
 * - code: alur PKCE bawaan (harus dibuka di browser yang sama).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  // `next` dinormalisasi + wajib prefix locale (sama dengan form login), default /<locale>/home. (B tiruan/haigie, review B-1.)
  const rawNext = searchParams.get('next');
  const lang = localeOfPath(rawNext ?? '');
  const next = appNextPath(rawNext, lang);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const code = searchParams.get('code');

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type && OTP_TYPES.has(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  // Google balik dengan ?error=... (mis. user batal) -> pesan "Google gagal"; selain itu link email kedaluwarsa/dipakai.
  const reason = searchParams.has('error') && !code && !tokenHash ? 'oauth' : 'link';
  if (ok) return NextResponse.redirect(new URL(next, origin));
  // Gagal: ke halaman login locale yang sama, bawa `next` biar habis login ulang tetap balik ke tujuan.
  // (Dulu `${next}/login`, jadi 404 kalau next = /en/blend/x. Fix B tiruan/haigie, 4 Des.)
  const target = new URL(`/${lang}/login`, origin);
  target.searchParams.set('error', reason);
  if (next !== `/${lang}/home`) target.searchParams.set('next', next);
  return NextResponse.redirect(target);
}
