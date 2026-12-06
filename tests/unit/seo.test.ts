import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { INDEXABLE_PATHS, pageAlternates, siteUrl, siteVerification } from '@/lib/seo/site';

const PAGES_DIR = path.join(process.cwd(), 'app', '[locale]');

/** Semua page.tsx di bawah app/[locale] → [rute tanpa locale, isi file]. Grup `(app)` nggak ikut di URL. */
function pages(dir = PAGES_DIR): [string, string][] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e): [string, string][] => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return pages(full);
    if (e.name !== 'page.tsx') return [];
    const route = path
      .relative(PAGES_DIR, path.dirname(full))
      .split(path.sep)
      .filter((s) => s && !/^\(.+\)$/.test(s))
      .map((s) => `/${s}`)
      .join('');
    return [[route, fs.readFileSync(full, 'utf8')]];
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('seo', () => {
  it('robots: endpoint diblokir, kartu share & halaman tetap boleh, sitemap absolut', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://movieblend.vercel.app/');
    const r = robots();
    expect(r.rules).toEqual({ userAgent: '*', allow: ['/', '/api/share/'], disallow: ['/api/', '/auth/'] });
    expect(r.sitemap).toBe('https://movieblend.vercel.app/sitemap.xml');
  });

  it('sitemap: cuma halaman publik di tiap bahasa, plus hreflang', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://movieblend.vercel.app');
    const s = sitemap();
    expect(s.map((e) => e.url)).toEqual([
      'https://movieblend.vercel.app/en',
      'https://movieblend.vercel.app/id',
      'https://movieblend.vercel.app/en/about',
      'https://movieblend.vercel.app/id/about',
      'https://movieblend.vercel.app/en/privacy',
      'https://movieblend.vercel.app/id/privacy',
    ]);
    expect(s[3]?.alternates?.languages).toEqual({
      en: 'https://movieblend.vercel.app/en/about',
      id: 'https://movieblend.vercel.app/id/about',
    });
    expect(s.some((e) => /\/(u|b|invite|home|films|login|settings)(\/|$)/.test(new URL(e.url).pathname.slice(3)))).toBe(false);
  });

  it('canonical + hreflang (x-default sama dengan header Link next-intl)', () => {
    expect(pageAlternates('id', '/about')).toEqual({
      canonical: '/id/about',
      languages: { en: '/en/about', id: '/id/about', 'x-default': '/en/about' },
    });
    expect(pageAlternates('en', '').languages['x-default']).toBe('/');
  });

  it('siteUrl tanpa garis miring di akhir, default localhost', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    expect(siteUrl()).toBe('http://localhost:3000');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.test//');
    expect(siteUrl()).toBe('https://example.test');
  });

  it('tag verifikasi cuma muncul kalau env diisi', () => {
    vi.stubEnv('GOOGLE_SITE_VERIFICATION', '');
    vi.stubEnv('BING_SITE_VERIFICATION', '');
    expect(siteVerification()).toBeUndefined();
    vi.stubEnv('GOOGLE_SITE_VERIFICATION', ' abc123 ');
    expect(siteVerification()).toEqual({ google: 'abc123' });
    vi.stubEnv('BING_SITE_VERIFICATION', 'B1N6');
    expect(siteVerification()).toEqual({ google: 'abc123', other: { 'msvalidate.01': 'B1N6' } });
  });

  it('tiap halaman: noindex, atau terdaftar di sitemap + punya canonical (halaman baru nggak keindeks diam-diam)', () => {
    const all = pages();
    expect(all.length).toBeGreaterThan(10);
    const indexable = new Set<string>(INDEXABLE_PATHS);
    for (const [route, src] of all) {
      if (route === '/[...rest]') continue; // 404: Next.js ngasih noindex sendiri.
      if (indexable.has(route)) {
        expect(src, route).toContain(`pageAlternates(locale, '${route}')`);
        expect(src, route).not.toMatch(/index:\s*false/);
      } else {
        expect(src, `${route} harus noindex atau masuk INDEXABLE_PATHS`).toMatch(/index:\s*false/);
      }
    }
    for (const p of INDEXABLE_PATHS) expect(all.map(([r]) => r), p).toContain(p);
  });

  it('favicon persegi, kelipatan 48 px (syarat Google Search; selain itu tampil ikon globe)', async () => {
    const { width, height } = await sharp(path.join(process.cwd(), 'app', 'icon.png')).metadata();
    expect(width).toBe(height);
    expect((width ?? 0) % 48).toBe(0);
  });
});
