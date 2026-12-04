import { describe, expect, it } from 'vitest';
import { appNextPath, localeOfPath } from '@/app/[locale]/_lib/next-path';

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

  it('localeOfPath', () => {
    expect(localeOfPath('/id/blend/x')).toBe('id');
    expect(localeOfPath('/en')).toBe('en');
    expect(localeOfPath('/')).toBe('en');
    expect(localeOfPath('/fr/x')).toBe('en');
  });
});
