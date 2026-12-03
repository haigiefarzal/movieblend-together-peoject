import { describe, expect, it } from 'vitest';
import { hashSubject, clientIp } from './ip';
import { allowedOrigins, isSameOrigin } from './origin';

describe('origin & ip', () => {
  it('origin sah: URL situs + origin request (preview)', () => {
    const req = new Request('https://movieblend-git-x.vercel.app/api/x', { method: 'POST', headers: { origin: 'https://movieblend-git-x.vercel.app' } });
    const allowed = allowedOrigins(req, 'https://movieblend.app');
    expect(allowed).toEqual(['https://movieblend.app', 'https://movieblend-git-x.vercel.app']);
    expect(isSameOrigin(req, allowed)).toBe(true);
    expect(isSameOrigin(new Request('https://movieblend.app/api', { method: 'POST', headers: { origin: 'https://movieblend.app.evil.com' } }), allowed)).toBe(false);
  });

  it('klien non-browser (tanpa Origin & Sec-Fetch-Site) dibiarin, same-site dari browser ditolak', () => {
    expect(isSameOrigin(new Request('https://a.app/api', { method: 'POST' }), ['https://a.app'])).toBe(true);
    expect(isSameOrigin(new Request('https://a.app/api', { method: 'POST', headers: { 'sec-fetch-site': 'same-site' } }), ['https://a.app'])).toBe(false);
  });

  it('IP dari x-forwarded-for entri pertama; disimpan cuma sebagai HMAC', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe('203.0.113.5');
    expect(clientIp(new Headers())).toBe('unknown');
    const h = hashSubject('203.0.113.5', 'secret');
    expect(h).not.toContain('203');
    expect(h).toBe(hashSubject('203.0.113.5', 'secret'));
    expect(h).not.toBe(hashSubject('203.0.113.5', 'other'));
  });
});
