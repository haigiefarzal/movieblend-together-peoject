import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';

/** Perbaikan review launch, sisi B (Orang B tiruan/haigie, 5 Des): link email, browser dalam aplikasi, foto profil. */

const verifyOtp = vi.fn<(arg: unknown) => Promise<{ error: null | { message: string } }>>(async () => ({ error: null }));
const exchangeCodeForSession = vi.fn<(code: string) => Promise<{ error: null }>>(async () => ({ error: null }));
const signOut = vi.fn(async () => ({ error: null }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession, signOut } }) }));
vi.mock('@/lib/env', () => ({ publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: 'https://movieblend.example' }) }));
vi.mock('./actions', () => ({ sendMagicLink: async () => ({ status: 'idle' }), signInWithGoogle: async () => {} }));
vi.mock('@/app/[locale]/login/actions', () => ({ sendMagicLink: async () => ({ status: 'idle' }), signInWithGoogle: async () => {} }));

const root = join(import.meta.dirname, '..', '..');
const src = (f: string) => readFileSync(join(root, f), 'utf8');
const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
const render = (el: ReactElement, locale: 'en' | 'id' = 'en') =>
  renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));

const SITE = 'https://movieblend.example';
const post = (path: string, fields: Record<string, string>, origin: string | null = SITE, fetchSite?: string) => {
  const body = new URLSearchParams(fields);
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
  if (origin) headers.origin = origin;
  if (fetchSite) headers['sec-fetch-site'] = fetchSite;
  return new NextRequest(`${SITE}${path}`, { method: 'POST', body, headers });
};

beforeEach(() => {
  verifyOtp.mockClear();
  exchangeCodeForSession.mockClear();
  signOut.mockClear();
});

describe('link email: token baru dipakai pas tombol dipencet (pemindai link nggak makan token)', () => {
  it('GET dari email = 303 ke halaman "Lanjut masuk", token belum dipakai', async () => {
    const { GET } = await import('@/app/auth/confirm/route');
    const res = await GET(new NextRequest(`${SITE}/auth/confirm?next=%2Fid%2Finvite%2Fabc&token_hash=pkce_abc123&type=email`));
    expect(res.status).toBe(303);
    const to = new URL(res.headers.get('location') ?? '');
    expect(to.pathname).toBe('/id/login/continue');
    expect(Object.fromEntries(to.searchParams)).toEqual({ token_hash: 'pkce_abc123', type: 'email', next: '/id/invite/abc' });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it('GET dengan token aneh / tipe aneh = nggak dioper, langsung ke login error=link', async () => {
    const { GET } = await import('@/app/auth/confirm/route');
    for (const q of ['token_hash=a%20b&type=email', 'token_hash=abc&type=weird']) {
      const res = await GET(new NextRequest(`${SITE}/auth/confirm?${q}`));
      expect(new URL(res.headers.get('location') ?? '').pathname).toBe('/en/login');
    }
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it('balikan Google (code) tetap langsung ditukar', async () => {
    const { GET } = await import('@/app/auth/confirm/route');
    const res = await GET(new NextRequest(`${SITE}/auth/confirm?code=xyz&next=%2Fen%2Fstart`));
    expect(exchangeCodeForSession).toHaveBeenCalledWith('xyz');
    expect(res.headers.get('location')).toBe(`${SITE}/en/start`);
  });

  it('POST dari situs sendiri = verifyOtp lalu ke tujuan; gagal = login bawa next', async () => {
    const { POST } = await import('@/app/auth/confirm/route');
    const ok = await POST(post('/auth/confirm', { token_hash: 'pkce_abc123', type: 'signup', next: '/en/invite/t1' }));
    expect(verifyOtp).toHaveBeenCalledWith({ type: 'signup', token_hash: 'pkce_abc123' });
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toBe(`${SITE}/en/invite/t1`);

    verifyOtp.mockResolvedValueOnce({ error: { message: 'expired' } });
    const bad = await POST(post('/auth/confirm', { token_hash: 'pkce_old', type: 'email', next: '/id/home' }));
    expect(bad.headers.get('location')).toBe(`${SITE}/id/login?error=link`);
  });

  it('POST dari situs lain = 403, token nggak dipakai (login CSRF); next luar situs dibuang', async () => {
    const { POST } = await import('@/app/auth/confirm/route');
    const res = await POST(post('/auth/confirm', { token_hash: 'pkce_attacker', type: 'email' }, 'https://evil.example'));
    expect(res.status).toBe(403);
    expect(verifyOtp).not.toHaveBeenCalled();
    const open = await POST(post('/auth/confirm', { token_hash: 'pkce_abc', type: 'email', next: 'https://evil.example/x' }));
    expect(open.headers.get('location')).toBe(`${SITE}/en/home`);
  });

  it('Origin: null (halaman no-referrer) diterima cuma kalau Sec-Fetch-Site same-origin', async () => {
    const { POST } = await import('@/app/auth/confirm/route');
    const fields = { token_hash: 'pkce_abc', type: 'email' };
    for (const site of ['cross-site', 'same-site', undefined]) {
      expect((await POST(post('/auth/confirm', fields, 'null', site))).status).toBe(403);
    }
    expect(verifyOtp).not.toHaveBeenCalled();
    expect((await POST(post('/auth/confirm', fields, 'null', 'same-origin'))).status).toBe(303);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it('halaman "Lanjut masuk": form POST ke /auth/confirm, noindex + referrer cuma ke situs sendiri, teks dari messages', () => {
    const page = src('app/[locale]/login/continue/page.tsx');
    expect(page).toContain('<form method="post" action="/auth/confirm"');
    for (const name of ['token_hash', 'type', 'next']) expect(page).toContain(`name="${name}"`);
    // Bukan no-referrer: itu bikin form POST ngirim Origin: null.
    expect(page).toContain("referrer: 'same-origin'");
    expect(page).toContain('robots: { index: false, follow: false }');
    for (const m of [en, id]) expect(Object.keys(m.auth.continue).sort()).toEqual(['body', 'button', 'title', 'why']);
  });

  it('keluar dari situs lain = 403, sesi tetap', async () => {
    const { POST } = await import('@/app/auth/signout/route');
    expect((await POST(post('/auth/signout', { next: '/en/start' }, 'https://evil.example'))).status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
    const res = await POST(post('/auth/signout', { next: '/en/start' }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(res.headers.get('location')).toBe(`${SITE}/en/login?next=%2Fen%2Fstart`);
  });

  it('"Ganti akun" dari halaman undangan (header no-referrer → Origin: null) tetap jalan, dari situs lain tetap 403', async () => {
    const { POST } = await import('@/app/auth/signout/route');
    expect((await POST(post('/auth/signout', { next: '/en/invite/t1' }, 'null', 'cross-site'))).status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
    const res = await POST(post('/auth/signout', { next: '/en/invite/t1' }, 'null', 'same-origin'));
    expect(res.headers.get('location')).toBe(`${SITE}/en/login?next=%2Fen%2Finvite%2Ft1`);
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});

describe('browser dalam aplikasi: tombol Google diganti petunjuk', () => {
  it('deteksi user agent', async () => {
    const { isInAppBrowser } = await import('@/app/[locale]/login/in-app');
    const inApp = [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 307.0.0.34.111',
      'Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.163 Mobile Safari/537.36 musical_ly_2023203030 BytedanceWebview/d8a21c6',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]',
      'Mozilla/5.0 (Linux; Android 12; Pixel 6; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Line/13.21.0',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    ];
    const browsers = [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.144 Mobile Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
    ];
    for (const ua of inApp) expect(isInAppBrowser(ua), ua).toBe(true);
    for (const ua of browsers) expect(isInAppBrowser(ua), ua).toBe(false);
  });

  it('render server = tombol Google (deteksi baru jalan setelah hydrate), petunjuk ada di en + id', async () => {
    const { LoginForm } = await import('@/app/[locale]/login/login-form');
    const html = render(createElement(LoginForm, { locale: 'en', next: '/en/home', google: true, turnstileSiteKey: undefined }));
    expect(html).toContain(en.auth.google);
    expect(html).not.toContain(en.auth.inAppGoogle);
    expect(src('app/[locale]/login/login-form.tsx')).toMatch(/inApp \? \([\s\S]*t\('inAppGoogle'\)[\s\S]*\) : \([\s\S]*signInWithGoogle/);
    for (const m of [en, id]) for (const k of ['inAppGoogle', 'copyPageLink', 'pageLinkCopied'] as const) expect(m.auth[k]).toBeTruthy();
  });
});

describe('foto profil: dikecilin di browser dulu (batas body Vercel 4,5 MB)', () => {
  it('batas client = server 4 MiB; ukuran setelah dikecilin', async () => {
    const { PFP_UPLOAD, fitWithin } = await import('@/components/identity/wardrobe');
    const { PFP_MAX_BYTES } = await import('@/lib/profile/pfp');
    expect(PFP_UPLOAD.maxBytes).toBe(PFP_MAX_BYTES);
    expect(PFP_MAX_BYTES).toBeLessThan(4_500_000 - 64 * 1024);
    expect(fitWithin(4032, 3024, 1024)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3000, 6000, 1024)).toEqual({ width: 512, height: 1024 });
    expect(fitWithin(600, 400, 1024)).toEqual({ width: 600, height: 400 });
    expect(fitWithin(10000, 1, 1024)).toEqual({ width: 1024, height: 1 });
  });

  it('foto di atas batas kecil dikecilin dulu, baru dicek ukurannya', () => {
    const panel = src('components/identity/PfpPanel.tsx');
    expect(panel.indexOf('shrinkPhoto(file, PFP_UPLOAD.maxSide)')).toBeGreaterThan(-1);
    expect(panel.indexOf('shrinkPhoto(file')).toBeLessThan(panel.indexOf("'too_large'"));
    expect(src('components/identity/shrink.ts')).toContain("'image/jpeg'");
    for (const m of [en, id]) {
      expect(m.wardrobe.pfp.uploadHelp).not.toMatch(/5 MB/);
      expect(m.wardrobe.pfp.preparing).toBeTruthy();
    }
  });
});
