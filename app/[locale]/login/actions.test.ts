import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryRateLimitStore, setRateLimitStore } from '@/lib/security/rate-limit.server';

const auth = {
  signInWithOtp: vi.fn(),
  signInWithOAuth: vi.fn(),
};

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth }) }));
vi.mock('@/lib/ops/log.server', () => ({ logWarn: vi.fn(), logError: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.7' }) }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { sendMagicLink, signInWithGoogle } = await import('./actions');

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const idle = { status: 'idle' } as const;

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://movieblend.example';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_value_long_enough';
  setRateLimitStore(memoryRateLimitStore());
  auth.signInWithOtp.mockResolvedValue({ error: null });
  auth.signInWithOAuth.mockResolvedValue({ data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google' }, error: null });
});

afterEach(() => {
  setRateLimitStore(null);
  delete process.env.PAUSE_SIGNUPS;
  vi.clearAllMocks();
});

describe('sendMagicLink', () => {
  it('neruskan token Turnstile ke Supabase + link balik ke /auth/confirm', async () => {
    const state = await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'id', 'cf-turnstile-response': 'tok' }));
    expect(state).toEqual({ status: 'sent' });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@example.com',
      options: {
        emailRedirectTo: 'https://movieblend.example/auth/confirm?next=%2Fid%2Fhome',
        shouldCreateUser: true,
        captchaToken: 'tok',
      },
    });
  });

  it('balik ke halaman asal (`next`) kalau aman, selain itu /<locale>/home', async () => {
    await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'en', next: '/en/invite/tok123' }));
    expect(auth.signInWithOtp).toHaveBeenLastCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ emailRedirectTo: 'https://movieblend.example/auth/confirm?next=%2Fen%2Finvite%2Ftok123' }) }),
    );
    await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'en', next: 'https://evil.example/x' }));
    expect(auth.signInWithOtp).toHaveBeenLastCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ emailRedirectTo: 'https://movieblend.example/auth/confirm?next=%2Fen%2Fhome' }) }),
    );
  });

  it('email/locale nggak valid ditolak tanpa manggil Supabase', async () => {
    expect(await sendMagicLink(idle, form({ email: 'bukan-email', locale: 'id' }))).toEqual({ status: 'invalid' });
    expect(await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'xx' }))).toEqual({ status: 'invalid' });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it('rate limit per email: 3 per 15 menit (huruf besar/kecil sama)', async () => {
    for (const email of ['a@example.com', 'A@example.com', ' a@EXAMPLE.com']) {
      expect((await sendMagicLink(idle, form({ email: email.trim(), locale: 'en' }))).status).toBe('sent');
    }
    const blocked = await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'en' }));
    expect(blocked.status).toBe('limited');
    expect(blocked.retryMinutes).toBeGreaterThan(0);
    expect(auth.signInWithOtp).toHaveBeenCalledTimes(3);
    // Email lain dari IP yang sama masih boleh.
    expect((await sendMagicLink(idle, form({ email: 'b@example.com', locale: 'en' }))).status).toBe('sent');
  });

  it('captcha gagal nggak makan kuota email (orang lain nggak bisa ngunci login korban)', async () => {
    for (let i = 0; i < 6; i++) {
      auth.signInWithOtp.mockResolvedValueOnce({ error: { code: 'captcha_failed', status: 400 } });
      expect((await sendMagicLink(idle, form({ email: 'korban@example.com', locale: 'en' }))).status).toBe('captcha');
    }
    expect((await sendMagicLink(idle, form({ email: 'korban@example.com', locale: 'en' }))).status).toBe('sent');
  });

  it('captcha gagal di Supabase -> status captcha; error lain disamarkan', async () => {
    auth.signInWithOtp.mockResolvedValueOnce({ error: { code: 'captcha_failed', status: 400 } });
    expect(await sendMagicLink(idle, form({ email: 'a@example.com', locale: 'en' }))).toEqual({ status: 'captcha' });
    auth.signInWithOtp.mockResolvedValueOnce({ error: { code: 'unexpected_failure', status: 500 } });
    expect(await sendMagicLink(idle, form({ email: 'b@example.com', locale: 'en' }))).toEqual({ status: 'error' });
  });

  it('PAUSE_SIGNUPS: nggak bikin user baru, pesannya sama buat semua email', async () => {
    process.env.PAUSE_SIGNUPS = 'true';
    auth.signInWithOtp.mockResolvedValueOnce({ error: { code: 'otp_disabled', status: 422 } });
    const unknown = await sendMagicLink(idle, form({ email: 'new@example.com', locale: 'en' }));
    const known = await sendMagicLink(idle, form({ email: 'old@example.com', locale: 'en' }));
    expect(unknown).toEqual({ status: 'paused' });
    expect(known).toEqual({ status: 'paused' });
    expect(auth.signInWithOtp.mock.calls[0]?.[0].options.shouldCreateUser).toBe(false);
  });
});

describe('signInWithGoogle', () => {
  it('redirect ke Google lewat Supabase (PKCE), balik ke /auth/confirm', async () => {
    await expect(signInWithGoogle(form({ locale: 'id' }))).rejects.toThrow('REDIRECT https://example.supabase.co/auth/v1/authorize?provider=google');
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://movieblend.example/auth/confirm?next=%2Fid%2Fhome', skipBrowserRedirect: true },
    });
  });

  it('locale aneh jatuh ke default; error -> balik ke login', async () => {
    auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: null }, error: { status: 400, code: 'validation_failed' } });
    await expect(signInWithGoogle(form({ locale: '../evil' }))).rejects.toThrow('REDIRECT /en/login?error=oauth');
  });
});
