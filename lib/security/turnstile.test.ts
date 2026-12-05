import { describe, expect, it, vi } from 'vitest';
import { verifyTurnstile } from './turnstile';

const base = { action: 'invite' as const, production: true, hostnames: ['movieblend.app'], ip: '203.0.113.1' };
const reply = (body: unknown) => vi.fn(async () => Response.json(body));

describe('verifyTurnstile', () => {
  it('produksi tanpa secret = fail-closed; dev tanpa secret = dilewati', async () => {
    expect(await verifyTurnstile('t', { ...base, secret: undefined })).toEqual({ ok: false, error: 'captcha_unconfigured' });
    expect(await verifyTurnstile(null, { ...base, production: false, secret: undefined })).toEqual({ ok: true, skipped: true });
  });

  it('secret uji Cloudflare ditolak di produksi, boleh di staging', async () => {
    const secret = '1x0000000000000000000000000000000AA';
    expect(await verifyTurnstile('t', { ...base, secret })).toEqual({ ok: false, error: 'captcha_unconfigured' });
    const fetchImpl = reply({ success: true });
    expect(await verifyTurnstile('t', { ...base, production: false, secret, fetchImpl })).toEqual({ ok: true });
  });

  it('token kosong / gagal / action atau hostname beda -> ditolak', async () => {
    const secret = 'live-secret';
    expect(await verifyTurnstile('', { ...base, secret })).toEqual({ ok: false, error: 'captcha_missing' });
    expect(await verifyTurnstile('t', { ...base, secret, fetchImpl: reply({ success: false }) })).toMatchObject({ ok: false });
    expect(await verifyTurnstile('t', { ...base, secret, fetchImpl: reply({ success: true, action: 'login', hostname: 'movieblend.app' }) })).toMatchObject({ ok: false });
    expect(await verifyTurnstile('t', { ...base, secret, fetchImpl: reply({ success: true, action: 'invite', hostname: 'evil.app' }) })).toMatchObject({ ok: false });
    const fetchImpl = vi.fn(async () => {
      throw new Error('timeout');
    });
    expect(await verifyTurnstile('t', { ...base, secret, fetchImpl })).toMatchObject({ ok: false });
  });

  it('lolos: kirim secret + token + IP ke siteverify', async () => {
    const fetchImpl = reply({ success: true, action: 'invite', hostname: 'movieblend.app' });
    expect(await verifyTurnstile('tok', { ...base, secret: 'live-secret', fetchImpl })).toEqual({ ok: true });
    const body = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({ secret: 'live-secret', response: 'tok', remoteip: '203.0.113.1' });
  });
});
