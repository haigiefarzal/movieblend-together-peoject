import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-redirect';

describe('safeNextPath', () => {
  it.each(['/en', '/id/blend/abc?x=1'])('path relatif %s diterima', (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([null, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)', '/en\r\nSet-Cookie: x'])(
    '%s ditolak -> fallback',
    (path) => {
      expect(safeNextPath(path, '/en')).toBe('/en');
    },
  );
});
