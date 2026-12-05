'use server';

import { z } from 'zod';
import { publicEnv } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { routing } from '@/i18n/routing';

export type MagicLinkState = { status: 'idle' | 'sent' | 'invalid' | 'error' };

const schema = z.object({
  email: z.email().max(254),
  locale: z.enum(routing.locales),
});

/**
 * Kirim magic link. TODO (hari 12–13, checklist keamanan): Turnstile + rate limit per IP.
 * Supabase sendiri sudah membatasi frekuensi email OTP.
 */
export async function sendMagicLink(_prev: MagicLinkState, formData: FormData): Promise<MagicLinkState> {
  const parsed = schema.safeParse({ email: formData.get('email'), locale: formData.get('locale') });
  if (!parsed.success) return { status: 'invalid' };

  const { email, locale } = parsed.data;
  const redirect = new URL('/auth/confirm', publicEnv().NEXT_PUBLIC_SITE_URL);
  redirect.searchParams.set('next', `/${locale}`);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirect.toString(), shouldCreateUser: true },
  });
  // Jangan bocorin apakah email terdaftar atau nggak: error dari Auth cuma dicatat di server.
  if (error) {
    console.error('signInWithOtp failed', error.status, error.code);
    return { status: 'error' };
  }
  return { status: 'sent' };
}
