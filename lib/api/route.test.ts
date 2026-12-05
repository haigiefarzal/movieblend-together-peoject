import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const getUser = vi.fn();
const logError = vi.fn();
const logWarn = vi.fn();
vi.mock('@/lib/supabase/server', () => ({ getUser: () => getUser() }));
vi.mock('@/lib/ops/log.server', () => ({
  logError: (...args: unknown[]) => logError(...args),
  logWarn: (...args: unknown[]) => logWarn(...args),
}));

const { route } = await import('./route');
const { HttpError } = await import('./errors');
const { memoryRateLimitStore, setRateLimitStore } = await import('@/lib/security/rate-limit.server');

const SITE = 'http://localhost:3000';
const USER = { id: '00000000-0000-4000-8000-00000000000a', email: 'a@example.com' };
const noParams = { params: Promise.resolve({}) };

function req(method: string, init: { headers?: Record<string, string>; body?: BodyInit; url?: string } = {}) {
  return new NextRequest(init.url ?? `${SITE}/api/test`, { method, headers: init.headers, body: init.body });
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  setRateLimitStore(memoryRateLimitStore());
  getUser.mockResolvedValue(USER);
});

afterEach(() => {
  setRateLimitStore(null);
  delete process.env.PAUSE_INVITES;
  delete process.env.TURNSTILE_SECRET_KEY;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const ok = () => NextResponse.json({ ok: true });

describe('route()', () => {
  it('wajib login -> 401 tanpa sesi, handler nggak jalan', async () => {
    getUser.mockResolvedValue(null);
    const handler = vi.fn(ok);
    const res = await route({ name: 't', auth: 'user', limit: 'userRead' }, handler)(req('GET'), noParams);
    expect(res.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it('respons sesi user default private, no-store', async () => {
    const res = await route({ name: 't', auth: 'user', limit: 'userRead' }, ok)(req('GET'), noParams);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('POST dari origin lain ditolak (CSRF), dari origin sendiri lolos', async () => {
    const h = route({ name: 't', auth: 'user', limit: 'userWrite' }, ok);
    expect((await h(req('POST', { headers: { origin: 'https://evil.example' } }), noParams)).status).toBe(403);
    expect((await h(req('POST', { headers: { origin: 'null' } }), noParams)).status).toBe(403);
    expect((await h(req('POST', { headers: { 'sec-fetch-site': 'cross-site' } }), noParams)).status).toBe(403);
    expect((await h(req('POST', { headers: { origin: SITE } }), noParams)).status).toBe(200);
  });

  it('sameSiteOnly: GET dari navigasi lintas situs ditolak sebelum kuota kepakai', async () => {
    const h = route({ name: 't', auth: 'user', limit: 'accountExport', sameSiteOnly: true }, ok);
    for (let i = 0; i < 5; i++) expect((await h(req('GET', { headers: { 'sec-fetch-site': 'cross-site' } }), noParams)).status).toBe(403);
    expect((await h(req('GET', { headers: { 'sec-fetch-site': 'same-origin' } }), noParams)).status).toBe(200);
    expect((await h(req('GET'), noParams)).status).toBe(200);
  });

  it('ekspor dan hapus akun punya kuota sendiri-sendiri', async () => {
    const exp = route({ name: 'e', auth: 'user', limit: 'accountExport' }, ok);
    const del = route({ name: 'd', auth: 'user', limit: 'accountDelete' }, ok);
    for (let i = 0; i < 4; i++) await exp(req('GET'), noParams);
    expect((await del(req('DELETE', { headers: { origin: SITE } }), noParams)).status).toBe(200);
  });

  it('rate limit per user -> 429 + Retry-After', async () => {
    const h = route({ name: 't', auth: 'user', limit: 'accountExport' }, ok); // 3 per hari
    for (let i = 0; i < 3; i++) expect((await h(req('GET'), noParams)).status).toBe(200);
    const res = await h(req('GET'), noParams);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await res.json()).toMatchObject({ error: 'rate_limited' });
  });

  it('rate limit per IP dicek sebelum login (flood anonim nggak nyentuh Auth)', async () => {
    const h = route({ name: 't', auth: 'public', limit: 'health' }, ok); // 60 per menit
    const ip = { 'x-forwarded-for': '203.0.113.9' };
    for (let i = 0; i < 60; i++) await h(req('GET', { headers: ip }), noParams);
    expect((await h(req('GET', { headers: ip }), noParams)).status).toBe(429);
    expect((await h(req('GET', { headers: { 'x-forwarded-for': '203.0.113.10' } }), noParams)).status).toBe(200);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('params & body divalidasi zod; body kegedean 413; JSON rusak 400', async () => {
    const h = route(
      { name: 't', auth: 'user', limit: 'userWrite', params: z.object({ id: z.uuid() }), body: z.object({ n: z.number() }).strict(), maxBytes: 32 },
      ({ params, body }) => NextResponse.json({ id: params.id, n: body.n }),
    );
    const id = '00000000-0000-4000-8000-000000000001';
    expect((await h(req('POST', { body: '{"n":1}' }), { params: Promise.resolve({ id: 'bukan-uuid' }) })).status).toBe(404);
    expect((await h(req('POST', { body: '{"n":1,"x":2}' }), { params: Promise.resolve({ id }) })).status).toBe(400);
    expect((await h(req('POST', { body: '{nope' }), { params: Promise.resolve({ id }) })).status).toBe(400);
    expect((await h(req('POST', { body: JSON.stringify({ n: 1, pad: 'é'.repeat(20) }) }), { params: Promise.resolve({ id }) })).status).toBe(413);
    const good = await h(req('POST', { body: '{"n":7}' }), { params: Promise.resolve({ id }) });
    expect(await good.json()).toEqual({ id, n: 7 });
  });

  it('HttpError jadi jawaban terencana; error lain 503 + dicatat tanpa bocorin pesan', async () => {
    const planned = route({ name: 't', auth: 'user', limit: 'userRead' }, () => {
      throw new HttpError('needs_verification', 403);
    });
    expect(await (await planned(req('GET'), noParams)).json()).toEqual({ error: 'needs_verification' });
    const broken = route({ name: 'boom', auth: 'user', limit: 'userRead' }, () => {
      throw new Error('select * from secrets');
    });
    const res = await broken(req('GET'), noParams);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'unavailable' });
    expect(logError).toHaveBeenCalledWith('boom', expect.any(Error), { status: 503 });
  });

  it('kill switch -> 503 paused', async () => {
    process.env.PAUSE_INVITES = 'true';
    const res = await route({ name: 't', auth: 'user', limit: 'inviteCreate', pause: 'invites' }, ok)(req('GET'), noParams);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'paused' });
  });

  it('Turnstile: token wajib & dicek ke Cloudflare kalau secret ada', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'real-secret-for-test-0000000000';
    const fetchMock = vi.fn(async () => Response.json({ success: true, action: 'invite', hostname: 'localhost' }));
    vi.stubGlobal('fetch', fetchMock);
    const h = route({ name: 't', auth: 'user', limit: 'inviteCreate', turnstile: 'invite' }, ok);
    expect((await h(req('POST'), noParams)).status).toBe(403);
    // Alasan gagal masuk log server (buat ngelacak salah secret/domain), bukan ke client.
    expect(logWarn).toHaveBeenCalledWith('t', expect.objectContaining({ message: 'turnstile no-token' }), { status: 403, code: 'captcha_missing' });
    expect((await h(req('POST', { headers: { 'x-turnstile-token': 'tok' } }), noParams)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('Turnstile belum disetting di produksi: 503 + dicatat (bukan diam-diam)', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const h = route({ name: 'blends.create', auth: 'user', limit: 'inviteCreate', turnstile: 'invite' }, ok);
    const res = await h(req('POST', { headers: { 'x-turnstile-token': 'tok' } }), noParams);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'captcha_unconfigured' });
    expect(logError).toHaveBeenCalledWith('blends.create', expect.any(Error), { status: 503 });
    vi.unstubAllEnvs();
  });
});
