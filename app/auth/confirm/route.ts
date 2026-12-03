import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/safe-redirect';
import { createClient } from '@/lib/supabase/server';

const OTP_TYPES = new Set<EmailOtpType>(['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change']);

/**
 * Tujuan link di email magic link.
 * - token_hash + type: template email kustom (disarankan; jalan walau link dibuka di browser lain).
 * - code: alur PKCE bawaan (harus dibuka di browser yang sama).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get('next'));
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
  const target = ok ? next : `${next === '/' ? '' : next}/login?error=${reason}`;
  return NextResponse.redirect(new URL(target, origin));
}
