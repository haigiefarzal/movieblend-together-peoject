import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Struktur halaman B: tiap page di app/[locale]/(app) wajib login sendiri (requireUser), karena layout nggak redirect
 * (dia nggak tahu path buat `next`).
 */
const root = join(import.meta.dirname, '..', '..', 'app', '[locale]', '(app)');

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return pages(p);
    return name === 'page.tsx' ? [p] : [];
  });
}

describe('halaman (app)', () => {
  const all = pages(root);
  it('ada halamannya', () => expect(all.length).toBeGreaterThan(0));
  for (const file of all)
    it(`${file.slice(root.length)} manggil requireUser`, () => {
      expect(readFileSync(file, 'utf8')).toMatch(/requireUser\(/);
    });
});
