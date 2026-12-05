import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { ContactDevelopers, ContactPanel } from '@/components/nav/ContactDevelopers';
import { DEVELOPERS } from '@/components/nav/developers';
import en from '@/messages/en.json';
import id from '@/messages/id.json';

const root = join(import.meta.dirname, '..', '..');
const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
const render = (el: ReactElement, locale: 'en' | 'id' = 'en') =>
  renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id }, el));

describe('kontak developer', () => {
  it('dua developer, tiap orang GitHub + TikTok, link https ke profil yang diminta owner', () => {
    expect(DEVELOPERS.map((d) => d.n)).toEqual([1, 2]);
    expect(DEVELOPERS.map((d) => d.links.map((l) => l.href))).toEqual([
      ['https://github.com/haigiefarzal', 'https://www.tiktok.com/@haigiefarzald'],
      ['https://github.com/mom0xing', 'https://www.tiktok.com/@plsholdmyhand'],
    ]);
    // TikTok = link https biasa (universal link / app link), bukan skema app yang bisa gagal di sebagian HP.
    for (const l of DEVELOPERS.flatMap((d) => d.links)) expect(new URL(l.href).protocol).toBe('https:');
  });

  it('tombol tertutup: dua logo, nama dari messages, belum ada panel', () => {
    const html = render(createElement(ContactDevelopers));
    expect(html).toContain(`aria-label="${en.contact.open}"`);
    expect(html).toContain('aria-expanded="false"');
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html).not.toContain('github.com');
  });

  it('panel: Developer 1 & 2, link tab baru aman, handle kelihatan, petunjuk buka aplikasi TikTok', () => {
    for (const [locale, m] of [['en', en], ['id', id]] as const) {
      const html = render(createElement(ContactPanel), locale);
      expect(html).toContain(m.contact.title);
      expect(html).toContain(m.contact.developer.replace('{n}', '1'));
      expect(html).toContain(m.contact.developer.replace('{n}', '2'));
      expect(html.match(/target="_blank"/g)).toHaveLength(4);
      expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(4);
      expect(html).toContain('@haigiefarzald');
      expect(html).toContain('@plsholdmyhand');
      expect(html.split(m.contact.tiktokHint).length - 1).toBe(2);
      expect(html.split(m.common.opensNewTab).length - 1).toBe(2);
    }
  });

  it('dipasang di kiri tombol masuk di landing + kepala halaman publik, header relatif buat panel', () => {
    for (const f of ['app/[locale]/page.tsx', 'components/nav/PublicHeader.tsx']) {
      const src = readFileSync(join(root, f), 'utf8');
      expect(src.indexOf('<ContactDevelopers')).toBeGreaterThan(-1);
      expect(src.indexOf('<ContactDevelopers')).toBeLessThan(src.indexOf("t('home.signIn')"));
      expect(src).toMatch(/<header className="relative z-30/);
    }
  });
});

describe('baris akun (pagar login CSRF)', () => {
  it('email kelihatan + "Ganti akun" = form POST ke /auth/signout bawa next', async () => {
    const { AccountLine } = await import('@/components/nav/AccountLine');
    for (const [locale, m] of [['en', en], ['id', id]] as const) {
      const html = render(createElement(AccountLine, { email: 'rafi@example.com', next: `/${locale}/start` }), locale);
      expect(html).toContain('<strong class="font-medium text-text">rafi@example.com</strong>');
      expect(html).toContain('action="/auth/signout" method="post"');
      expect(html).toContain(`name="next" value="/${locale}/start"`);
      expect(html).toContain(m.account.notYou);
    }
    expect(render(createElement(AccountLine, { email: null, next: '/en/start' }))).toBe('');
  });

  it('dipasang di /start + halaman undangan (yang udah login), sign out balik ke login bawa next yang divalidasi', () => {
    const src = (f: string) => readFileSync(join(root, f), 'utf8');
    expect(src('components/onboarding/Onboarding.tsx')).toContain('<AccountLine email={email} next={self}');
    expect(src('app/[locale]/(app)/start/page.tsx')).toContain('email={user.email ?? null}');
    expect(src('components/blend/InviteView.tsx')).toContain("{viewer !== 'anon' && <AccountLine email={email} next={self} />}");
    expect(src('app/[locale]/invite/[token]/page.tsx')).toContain('email={user?.email ?? null}');
    const signout = src('app/auth/signout/route.ts');
    expect(signout).toMatch(/appNextPath\(raw, locale\)/);
    expect(signout).toContain('/login?next=${encodeURIComponent(next)}');
  });
});
