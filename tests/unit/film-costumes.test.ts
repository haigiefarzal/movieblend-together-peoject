import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { FILM_SEED, filmRaw } from '@/app/[locale]/styleguide/views/fixtures';
import { CoinTopUp, type PayBlock } from '@/components/identity/CoinTopUp';
import { FILMS } from '@/components/identity/films';
import { ItemInfo } from '@/components/identity/ItemInfo';
import { ItemTile } from '@/components/identity/ItemTile';
import {
  CHECKOUT_COINS_KEY,
  CHECKOUT_SKU_KEY,
  TABS,
  checkoutLanded,
  clearCheckoutSku,
  coinState,
  filmGroups,
  itemsInTab,
  pendingCheckoutCoins,
  rememberCheckoutCoins,
  suggestedPack,
  tabOf,
  toWardrobeItems,
  type RawWardrobeItem,
  type WardrobeItem,
} from '@/components/identity/wardrobe';
import { COSTUME_TRIAL_DAYS, costumeTrial } from '@/lib/items/trial';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import en from '@/messages/en.json';
import id from '@/messages/id.json';

// Link next-intl butuh router Next; di tes cukup <a> biasa (sama dengan tes Lobi).
vi.mock('@/i18n/navigation', async () => {
  const react = await import('react');
  function Link({ href, children, ...rest }: { href: string; children?: React.ReactNode } & Record<string, unknown>) {
    return react.createElement('a', { href, ...rest }, children);
  }
  return { Link, useRouter: () => ({ refresh() {}, push() {}, replace() {} }), usePathname: () => '/wardrobe' };
});

/**
 * Kostum film (docs/film-costumes.md, Orang B tiruan/haigie): katalog migration = fixture = FILMS = messages, tab Film
 * ngumpulin per film, trial 14 hari, status koin per item, balik dari checkout paket koin, dan route beli lewat server.
 */
const root = join(import.meta.dirname, '..', '..');
const migration = readFileSync(join(root, 'supabase', 'migrations', '20261216000001_film_costumes.sql'), 'utf8');
const src = (p: string) => readFileSync(join(root, p), 'utf8');

/** Baris kostum film di migration: slug, kind, rarity, socket, harga, film, tmdb. */
const ROWS = [
  ...migration.matchAll(
    /\('([a-z0-9-]+)', 'item\.[A-Za-z]+', '([a-z]+)', '([a-z]+)', 'shop', false, null, jsonb_build_object\('socket', '([A-Za-z]+)', 'value', '\1'\), null, null, (\d+), 'film', '([a-z0-9-]+)', (\d+)\)/g,
  ),
].map((m) => [m[1]!, m[2]!, m[3]!, m[4]!, Number(m[5]), m[6]!, Number(m[7])] as const);

const trialItems = toWardrobeItems(filmRaw([], true));
const byslug = (list: WardrobeItem[], slug: string) => list.find((i) => i.slug === slug)!;

describe('kostum film: katalog', () => {
  it('migration = fixture lab (slug, jenis, kelangkaan, soket, harga, film, TMDB)', () => {
    expect(ROWS.length).toBeGreaterThanOrEqual(15);
    expect(ROWS.map((r) => [...r])).toEqual(FILM_SEED.map((r) => [...r]));
  });

  it('tiap film di migration dikenal FILMS (judul + tahun) dan judulnya ada di en + id', () => {
    for (const [, , , , , film] of ROWS) {
      expect(Object.hasOwn(FILMS, film), film).toBe(true);
      const key = FILMS[film as keyof typeof FILMS].key;
      expect((en.wardrobe.film.titles as Record<string, string>)[key], film).toBeTruthy();
      expect((id.wardrobe.film.titles as Record<string, string>)[key], film).toBeTruthy();
    }
  });

  it('harga koin ikut kelangkaan (umum 80, langka 120, epik 200, legendaris 300)', () => {
    const price = { common: 80, rare: 120, epic: 200, legendary: 300 } as Record<string, number>;
    for (const [slug, , rarity, , coins] of ROWS) expect(coins, slug).toBe(price[rarity]);
  });

  it('tab Film paling depan; item film cuma tampil di tab Film', () => {
    expect(TABS[0]).toBe('film');
    for (const i of trialItems) expect(tabOf(i)).toBe('film');
    expect(itemsInTab(trialItems, 'outfit')).toEqual([]);
    expect(itemsInTab(trialItems, 'film')).toHaveLength(trialItems.length);
  });

  it('dikelompokin per film (urutan FILMS), kostum dulu, yang paling langka di depan', () => {
    const groups = filmGroups(trialItems);
    expect(groups.map((g) => g.film)).toEqual(Object.keys(FILMS));
    const jl = groups.find((g) => g.film === 'justice-league')!;
    expect(jl.items[0]!.slug).toBe('batman-justice-league'); // legendaris
    expect(jl.items.at(-1)!.kind).toBe('accessory');
    expect(jl.tmdbId).toBe(141052);
    const lms = groups.find((g) => g.film === 'little-miss-sunshine')!;
    expect(lms.items.at(-1)!.kind).toBe('backdrop');
  });

  it('data aneh dibuang / dinetralin: film nggak dikenal, harga bukan bilangan bulat positif', () => {
    const base = filmRaw([], true)[0]!;
    const weird = (over: Partial<RawWardrobeItem>) => toWardrobeItems([{ ...base, ...over }]);
    expect(weird({ film: 'unknown-film' })).toEqual([]);
    expect(weird({ film: null })).toEqual([]);
    expect(weird({ priceCoins: -5 })[0]!.priceCoins).toBeNull();
    expect(weird({ priceCoins: 1.5 })[0]!.priceCoins).toBeNull();
    expect(weird({ tmdbId: -1 })[0]!.tmdbId).toBeNull();
    // `wearable` dari server cuma berlaku buat koleksi film; item biasa ikut `owned`.
    const plain: RawWardrobeItem = { ...base, collection: null, film: null, owned: false, wearable: true, kind: 'outfit', slug: 'hoodie' };
    expect(toWardrobeItems([plain])[0]!.wearable).toBe(false);
  });
});

describe('kostum film: trial + koin', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  it('trial: sisa hari dibulatkan ke atas, habis = 0, data rusak = null', () => {
    expect(COSTUME_TRIAL_DAYS).toBe(14);
    expect(costumeTrial('2026-12-19T12:00:00Z', now)).toEqual({ endsAt: '2026-12-19T12:00:00.000Z', active: true, daysLeft: 9 });
    expect(costumeTrial('2026-12-10T13:00:00Z', now)?.daysLeft).toBe(1);
    expect(costumeTrial('2026-12-10T12:00:00Z', now)).toMatchObject({ active: false, daysLeft: 0 });
    expect(costumeTrial(null, now)).toBeNull();
    expect(costumeTrial('bukan tanggal', now)).toBeNull();
  });

  it('trial sama dengan database: 14 hari sejak daftar', () => {
    expect(migration).toMatch(/created_at \+ interval '14 days'/);
  });

  it('status koin per item', () => {
    const ended = toWardrobeItems(filmRaw(['tyler-durden-fight-club'], false));
    expect(coinState(byslug(ended, 'tyler-durden-fight-club'), 0)).toBe('owned');
    expect(coinState(byslug(trialItems, 'batman-justice-league'), 0)).toBe('trial');
    expect(coinState(byslug(ended, 'batman-justice-league'), 300)).toBe('buy');
    expect(coinState(byslug(ended, 'batman-justice-league'), 299)).toBe('short');
    expect(coinState({ owned: false, wearable: false, priceCoins: null }, 999)).toBe('unpriced');
  });

  it('paket yang disarankan = paket terkecil yang nutup kekurangan', () => {
    const packs = [
      { sku: 'coins-1400', coins: 1400, priceCents: 1999, currency: 'USD' },
      { sku: 'coins-300', coins: 300, priceCents: 499, currency: 'USD' },
      { sku: 'coins-650', coins: 650, priceCents: 999, currency: 'USD' },
    ];
    expect(suggestedPack(packs, 100)?.sku).toBe('coins-300');
    expect(suggestedPack(packs, 300)?.sku).toBe('coins-300');
    expect(suggestedPack(packs, 301)?.sku).toBe('coins-650');
    expect(suggestedPack(packs, 5000)?.sku).toBe('coins-1400');
    expect(suggestedPack([], 10)).toBeNull();
  });

  it('balik dari checkout paket koin: selesai kalau saldo server naik, bukan karena entitlement lama', () => {
    const old = [{ sku: 'coins-650', status: 'active', granted_at: '2026-11-01T00:00:00Z' }];
    expect(checkoutLanded({ entitlements: old, coins: 80 }, 'coins-650', 80)).toBe(false);
    expect(checkoutLanded({ entitlements: old, coins: 730 }, 'coins-650', 80)).toBe(true);
    expect(checkoutLanded({ entitlements: old }, 'coins-650', 80)).toBe(false);
    // Item (tanpa saldo awal): aturan lama, entitlement aktif buat SKU itu.
    expect(checkoutLanded({ entitlements: [{ sku: 'velvet-curtain', status: 'active', granted_at: '2026-12-10T11:59:00Z' }] }, 'velvet-curtain', null)).toBe(true);
  });

  it('saldo awal disimpan per tab + dibersihin bareng SKU; isi aneh diabaikan', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    rememberCheckoutCoins(350.9, storage);
    expect(pendingCheckoutCoins(storage)).toBe(350);
    store.set(CHECKOUT_SKU_KEY, 'coins-650');
    clearCheckoutSku(storage);
    expect(store.size).toBe(0);
    store.set(CHECKOUT_COINS_KEY, '1e9');
    expect(pendingCheckoutCoins(storage)).toBeNull();
    expect(pendingCheckoutCoins(null)).toBeNull();
  });
});

describe('kostum film: server', () => {

  it('beli lewat route server: login + rate limit + zod ketat, user dari sesi (bukan body), fungsi DB service role', () => {
    const r = src('app/api/me/items/buy/route.ts');
    expect(r).toMatch(/route\(\{ name: 'me\.items\.buy', auth: 'user', limit: 'coinBuy', body/);
    expect(r).toMatch(/z\.object\(\{ itemId: z\.uuid\(\) \}\)\.strict\(\)/);
    expect(r).toMatch(/rpc\('buy_item_with_coins', \{ p_user: user\.id, p_item_id: input\.itemId \}\)/);
    expect(migration).toMatch(/grant execute on function public\.buy_item_with_coins\(uuid, uuid\) to service_role/);
    expect(migration).toMatch(/revoke execute on function public\.buy_item_with_coins\(uuid, uuid\) from public, anon, authenticated/);
  });

  it('checkout: paket koin boleh dibeli berkali-kali, item tetap sekali', () => {
    const r = src('app/api/billing/checkout/route.ts');
    expect(r).toMatch(/if \(product\.coins === null\) \{[\s\S]*already_owned/);
  });

  it('checkout: cek 18+ cuma satu (punya A, lib/billing/age.ts), sebelum Polar dipanggil; kode diskon mati', () => {
    const r = src('app/api/billing/checkout/route.ts');
    expect(r.match(/purchaseAgeError\(/g)).toHaveLength(1);
    expect(r.match(/is_adult/g)).toHaveLength(1);
    expect(r).not.toMatch(/HttpError\('adults_only'/);
    expect(r.indexOf('purchaseAgeError(')).toBeLessThan(r.indexOf('createCheckout('));
    expect(src('lib/billing/polar.ts')).toMatch(/allow_discount_codes: false/);
  });

  it('webhook: grant, refund penuh, refund sebagian dikunci per order; refund sebagian lewat fungsi server', () => {
    for (const fn of ['billing_grant', 'billing_revoke', 'billing_partial_refund']) {
      const body = migration.slice(migration.indexOf(`create or replace function public.${fn}(`));
      const end = body.indexOf('$$;');
      expect(body.slice(0, end), fn).toMatch(/perform pg_advisory_xact_lock\(hashtextextended\('polar:' \|\| p_order, 0\)\);\s*insert into public\.webhook_events/);
    }
    expect(migration).toMatch(/grant execute on function public\.billing_partial_refund\(text, text, text, integer, integer\) to service_role/);
    expect(migration).toMatch(/revoke execute on function public\.billing_partial_refund\(text, text, text, integer, integer\) from public, anon, authenticated/);
    expect(src('lib/billing/webhook.server.ts')).toMatch(/rpc\('billing_partial_refund'/);
  });

  it('cron: lepas trial di sub-transaksi sendiri (gagal = dicatat, retensi tetap jalan)', () => {
    expect(migration).toMatch(/begin\s+v_trials := public\.release_expired_trials\(\);\s+exception when others then/);
  });

  it('paket koin: harga seed = keputusan owner 5 Des (300 / 650 / 1400 koin, $4,99 / $9,99 / $19,99), nonaktif', () => {
    const packs = [...migration.matchAll(/\('(coins-\d+)', null, null, (\d+), (\d+), 'USD', false\)/g)].map((m) => [m[1], Number(m[2]), Number(m[3])]);
    expect(packs).toEqual([
      ['coins-300', 300, 499],
      ['coins-650', 650, 999],
      ['coins-1400', 1400, 1999],
    ]);
    expect(migration).not.toMatch(/coins-120/);
  });

  it('ekspor data ikut bawa saldo + buku besar koin', () => {
    const me = src('lib/profile/me.server.ts');
    expect(me).toMatch(/from\('coin_wallets'\)/);
    expect(me).toMatch(/from\('coin_ledger'\)/);
    expect(me).toMatch(/coins: \{\s*balance:/);
  });

  it('Ruang Ganti ngelepas kostum trial yang habis SEBELUM loadout dibaca', () => {
    const w = src('lib/items/wardrobe.server.ts');
    expect(w).toMatch(/released\.then\(\(\) => currentLoadout\(userId\)\)/);
  });

  it('client nggak pernah ngirim harga atau saldo', () => {
    const v = src('components/identity/WardrobeView.tsx');
    const unlock = v.slice(v.indexOf('const onUnlock'), v.indexOf('const onPack'));
    expect(unlock).toMatch(/body: \{ itemId: item\.id \}/);
    expect(unlock).not.toMatch(/body: \{[^}]*(price|coins|balance)/);
    const pack = v.slice(v.indexOf('const onPack'), v.indexOf('const openTopUp'));
    expect(pack.indexOf('if (fixture)')).toBeLessThan(pack.indexOf("'/api/billing/checkout'"));
    expect(pack.indexOf('rememberCheckoutCoins(')).toBeLessThan(pack.indexOf('location.assign'));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Render (tanpa browser)
// ---------------------------------------------------------------------------------------------------------------

function render(el: ReactElement, locale: 'en' | 'id' = 'en'): string {
  const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
  return renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));
}
const noop = () => {};
const trial = costumeTrial('2026-12-19T12:00:00Z', new Date('2026-12-10T12:00:00Z'));
const info = (item: WardrobeItem, over: Partial<ComponentProps<typeof ItemInfo>> = {}, locale: 'en' | 'id' = 'en') =>
  render(
    createElement(ItemInfo, {
      item,
      worn: false,
      busy: false,
      billingEnabled: true,
      buying: false,
      trial,
      onWear: noop,
      onTakeOff: noop,
      onBuy: noop,
      onUnlock: noop,
      onTopUp: noop,
      ...over,
    }),
    locale,
  );

describe('kostum film: render', () => {
  const ended = toWardrobeItems(filmRaw(['tyler-durden-fight-club'], false));

  it('trial: bisa langsung dipakai + tombol buka pakai koin; film + link Letterboxd', () => {
    const html = info(byslug(trialItems, 'superman-justice-league'), { coins: 350 });
    expect(html).toContain('Wear');
    expect(html).toContain('Unlock for 200 coins');
    expect(html).toContain('Free to wear until');
    expect(html).toContain('https://letterboxd.com/tmdb/141052');
    expect(html).toContain('Justice League');
    expect(html).toContain('2017');
  });

  it('trial habis + saldo kurang: digembok, "kurang N koin", tombol Top up, nggak ada Pakai', () => {
    const html = info(byslug(ended, 'batman-justice-league'), { coins: 80 });
    expect(html).toContain('Unlock it for 300 coins');
    expect(html).toContain('You need 220 more coins');
    expect(html).toContain('Top up coins');
    expect(html).not.toContain('>Wear<');
  });

  it('udah dibeli: tanggal punya, tanpa harga', () => {
    const html = info(byslug(ended, 'tyler-durden-fight-club'), { coins: 0 }, 'id');
    expect(html).toContain('Punya kamu sejak');
    expect(html).not.toContain('Buka pakai');
  });

  it('kotak grid: harga koin buat yang belum dibeli, digembok cuma kalau trial habis', () => {
    const tile = (it0: WardrobeItem) =>
      render(createElement(ItemTile, { item: it0, loadout: DEFAULT_LOADOUT, signatureColor: null, worn: false, selected: false, busy: false, onPick: noop }));
    const inTrial = tile(byslug(trialItems, 'batman-justice-league'));
    expect(inTrial).toContain('free during your trial');
    expect(inTrial).not.toContain('Locked');
    const locked = tile(byslug(ended, 'batman-justice-league'));
    expect(locked).toContain('300 coins to unlock');
    const owned = tile(byslug(ended, 'tyler-durden-fight-club'));
    expect(owned).not.toContain('coins to unlock');
  });

  it('nama pendek di grup film, nama lengkap tetap dibacain pembaca layar', () => {
    const html = render(
      createElement(ItemTile, { item: byslug(trialItems, 'batman-justice-league'), loadout: DEFAULT_LOADOUT, signatureColor: null, worn: false, selected: false, busy: false, onPick: noop, shortName: 'Batman' }),
    );
    expect(html).toContain('>Batman – Justice League,');
    expect(html).toMatch(/>Batman<\/span>/);
  });
});

describe('sheet top-up: 18+', () => {
  const packs = [{ sku: 'coins-300', coins: 300, priceCents: 499, currency: 'USD' }];
  const sheet = (payBlock: PayBlock, billingEnabled = true, locale: 'en' | 'id' = 'en') =>
    render(createElement(CoinTopUp, { open: true, onClose: noop, packs, billingEnabled, payBlock, coins: 0, missing: 0, busySku: null, onBuy: noop }), locale);
  const esc = (x: string) => x.replace(/'/g, '&#x27;');
  it('18+ yang dikonfirmasi: daftar paket + harga', () => {
    const html = sheet(null);
    expect(html).toContain(esc(en.wardrobe.coins.lede));
    expect(html).toContain('$4.99');
  });
  it('tahun lahir belum diisi: ajakan konfirmasi di Pengaturan, nggak nyebut 18 (kalimat umur netral)', () => {
    for (const [locale, m] of [['en', en], ['id', id]] as const) {
      const html = sheet('age_required', true, locale);
      expect(html).toContain(esc(m.wardrobe.coins.ageRequired));
      expect(html).toContain(m.wardrobe.coins.confirmAge);
      expect(html).toContain('href="/settings#age"'); // Link next-intl nambah prefix locale sendiri
      expect(html).not.toContain('$4.99');
      expect(html.replace(/<[^>]+>/g, ' ')).not.toMatch(/\b18\b/); // teks yang kebaca, bukan atribut / path SVG
    }
  });
  it('udah dikonfirmasi di bawah 18: kalimat 18+, tanpa tombol beli', () => {
    const html = sheet('adults_only');
    expect(html).toContain(esc(en.wardrobe.coins.adultsOnly));
    expect(html).not.toContain(en.wardrobe.coins.confirmAge);
    expect(html).not.toContain('$4.99');
  });
  it('bayar mati: "segera hadir" (bukan kalimat umur)', () => {
    for (const block of [null, 'age_required', 'adults_only'] as const) {
      const html = sheet(block, false);
      expect(html).toContain(esc(en.wardrobe.coins.comingSoon));
      expect(html).not.toContain(esc(en.wardrobe.coins.adultsOnly));
      expect(html).not.toContain(esc(en.wardrobe.coins.ageRequired));
    }
  });
  it('halaman Ruang Ganti pakai purchaseAgeError yang sama dengan checkout; Pengaturan punya #age', () => {
    expect(src('app/[locale]/(app)/wardrobe/page.tsx')).toMatch(/payBlock=\{purchaseAgeError\(/);
    expect(src('components/settings/SettingsView.tsx')).toContain('<Section id="age"');
  });
});
