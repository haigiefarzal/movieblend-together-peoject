import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { styleguideEnabled } from '@/app/[locale]/styleguide/gate';

/** Fixture view /styleguide pakai komponen asli (hapus akun, simpan profil, bikin undangan): wajib mati di produksi. */
describe('pintu /styleguide', () => {
  it('mati di produksi, nyala di dev & preview', () => {
    expect(styleguideEnabled({ NODE_ENV: 'production', VERCEL_ENV: 'production' })).toBe(false);
    expect(styleguideEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(styleguideEnabled({ NODE_ENV: 'production', VERCEL_ENV: 'preview' })).toBe(true);
    expect(styleguideEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(styleguideEnabled({ NODE_ENV: 'test' })).toBe(true);
  });

  it('STYLEGUIDE=1 / 0 menang', () => {
    expect(styleguideEnabled({ NODE_ENV: 'production', STYLEGUIDE: '1' })).toBe(true);
    expect(styleguideEnabled({ NODE_ENV: 'production', VERCEL_ENV: 'production', STYLEGUIDE: '1' })).toBe(true);
    expect(styleguideEnabled({ NODE_ENV: 'development', STYLEGUIDE: '0' })).toBe(false);
  });

  // Dicek per halaman, bukan di layout: notFound() di layout Next 16 tetap ngirim isi halaman (status doang yang 404).
  const root = join(import.meta.dirname, '..', '..', 'app', '[locale]', 'styleguide');
  const pages = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return pages(full);
      return name === 'page.tsx' ? [full] : [];
    });

  it('ada halaman styleguide', () => expect(pages(root).length).toBeGreaterThan(3));
  for (const file of pages(root))
    it(`${file.slice(root.length)} dikunci styleguideEnabled() → notFound()`, () => {
      expect(readFileSync(file, 'utf8')).toMatch(/!styleguideEnabled\(\)\) notFound\(\);/);
    });
});
