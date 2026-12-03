import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from './headers';

const prod = { supabaseUrl: 'https://abc.supabase.co', dev: false, https: true };

function directives(csp: string) {
  return Object.fromEntries(csp.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1)]));
}

describe('CSP', () => {
  it('produksi: tanpa unsafe-eval, sumber eksternal cuma yang dibutuhin', () => {
    const d = directives(contentSecurityPolicy(prod));
    expect(d['script-src']).toEqual(["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", 'https://challenges.cloudflare.com']);
    expect(d['connect-src']).toEqual(["'self'", 'https://abc.supabase.co', 'wss://abc.supabase.co', 'https://challenges.cloudflare.com']);
    expect(d['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https://image.tmdb.org', 'https://abc.supabase.co']);
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d['object-src']).toEqual(["'none'"]);
    expect(d['base-uri']).toEqual(["'self'"]);
    expect(d['form-action']).toEqual(["'self'", 'https://abc.supabase.co', 'https://accounts.google.com']);
    expect(d['upgrade-insecure-requests']).toEqual([]);
  });

  it('dev: unsafe-eval + websocket HMR, tanpa upgrade-insecure-requests', () => {
    const d = directives(contentSecurityPolicy({ supabaseUrl: undefined, dev: true, https: false }));
    expect(d['script-src']).toContain("'unsafe-eval'");
    expect(d['connect-src']).toContain('ws:');
    expect(d['upgrade-insecure-requests']).toBeUndefined();
  });

  it('URL Supabase rusak nggak nyelipin teks aneh ke CSP', () => {
    const csp = contentSecurityPolicy({ supabaseUrl: "x; script-src *", dev: false, https: true });
    expect(csp).not.toContain('script-src *');
  });

  it('HSTS cuma di HTTPS produksi', () => {
    expect(securityHeaders(prod).map((h) => h.key)).toContain('Strict-Transport-Security');
    expect(securityHeaders({ ...prod, https: false }).map((h) => h.key)).not.toContain('Strict-Transport-Security');
  });
});
