import { describe, expect, it } from 'vitest';
import { appNextPath, localeOfPath } from '@/lib/next-path';

describe('appNextPath (tujuan setelah login)', () => {
  it('path di situs sendiri dengan prefix locale diterima', () => {
    expect(appNextPath('/id/invite/abc', 'id')).toBe('/id/invite/abc');
    expect(appNextPath('/en/blend/123?reveal=1', 'id')).toBe('/en/blend/123?reveal=1');
    expect(appNextPath('/en', 'en')).toBe('/en');
  });

  it('kosong / luar situs / tanpa locale → /<lang>/home', () => {
    for (const bad of [null, undefined, '', 'https://evil.com', '//evil.com', '/\\evil.com', '/auth/confirm', '/xx/home', '/home', 42, '/en\n/x'])
      expect(appNextPath(bad, 'id')).toBe('/id/home');
    expect(appNextPath(`/en/${'a'.repeat(600)}`, 'en')).toBe('/en/home');
  });

  it('segmen titik dinormalisasi dulu, baru prefix locale-nya dicek (review keamanan B-1)', () => {
    for (const bad of [
      '/en/../auth/confirm?token_hash=x&type=email',
      '/en/%2e%2e/api/me/export',
      '/en/%2E%2E/api/me/export',
      '/en/.%2e/api/me',
      '/en/..\\api/me/export',
      '/en/..//evil.com',
      '/id/../../x',
    ])
      expect(appNextPath(bad, 'en')).toBe('/en/home');
    // Yang tetap di dalam prefix locale boleh, hasilnya versi normal.
    expect(appNextPath('/en/./blend/1', 'en')).toBe('/en/blend/1');
    expect(appNextPath('/en/x/../invite/abc?y=1#frag', 'en')).toBe('/en/invite/abc?y=1');
    expect(appNextPath('/id/../en/blend/2', 'id')).toBe('/en/blend/2');
    expect(appNextPath('/en?tab=1', 'en')).toBe('/en?tab=1');
  });

  it('localeOfPath', () => {
    expect(localeOfPath('/id/blend/x')).toBe('id');
    expect(localeOfPath('/en')).toBe('en');
    expect(localeOfPath('/')).toBe('en');
    expect(localeOfPath('/fr/x')).toBe('en');
  });
});
