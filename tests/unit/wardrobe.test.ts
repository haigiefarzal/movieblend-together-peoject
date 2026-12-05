import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvatarWithDecoration } from '@/components/identity/AvatarWithDecoration';
import { ItemInfo } from '@/components/identity/ItemInfo';
import { ItemTile } from '@/components/identity/ItemTile';
import { itemKey } from '@/components/identity/item-key';
import {
  ACCESSORY_SOCKETS,
  CHECKOUT_SKU_KEY,
  PFP_UPLOAD,
  SKIN_TONES,
  TABS,
  clearCheckoutSku,
  decorationFrame,
  hasFreshEntitlement,
  pendingCheckoutSku,
  priceAmount,
  rememberCheckoutSku,
  isMainSlot,
  isWorn,
  itemsInTab,
  pfpFileProblem,
  progressPercent,
  slotFor,
  sortForTab,
  takeOff,
  toWardrobeItems,
  unlockSpec,
  wear,
  withSlotFrom,
  wornSlug,
  type RawWardrobeItem,
  type WardrobeItem,
} from '@/components/identity/wardrobe';
import { PFP_MAX_BYTES } from '@/lib/profile/pfp';
import { DEFAULT_LOADOUT, type PublicLoadout, type PublicProfile } from '@/lib/profile/public';
import en from '@/messages/en.json';
import id from '@/messages/id.json';

/**
 * Ruang Ganti + profil publik + balik dari checkout (B5/B6, Orang B tiruan/haigie). Yang dites: katalog asli kebaca
 * utuh, pasang/lepas di loadout sama aturannya dengan `equip_item`, syarat unlock kebaca semua, validasi bingkai &
 * upload, polling checkout nggak percaya URL, dan profil publik nggak bocorin bingkai premium.
 */

const root = join(import.meta.dirname, '..', '..');

// ---------------------------------------------------------------------------------------------------------------
// Katalog asli dari migration → bentuk yang dikirim wardrobeFor() (owned/progress diisi di tes).
// ---------------------------------------------------------------------------------------------------------------

const ROW =
  /\('([a-z0-9-]+)', 'item\.[A-Za-z]+', '([a-z]+)', '([a-z]+)', '([a-z]+)', (true|false), (null|jsonb_build_object\('animated', '([^']+)', 'still', '([^']+)'\)), (null|jsonb_build_object\('socket', '([A-Za-z]+)', 'value', '[^']+'\)), (null|'[^']+'), (null|\d+)\)/g;

function seed(): RawWardrobeItem[] {
  const sql = readFileSync(join(root, 'supabase', 'migrations', '20261209000001_items_seed.sql'), 'utf8');
  return [...sql.matchAll(ROW)].map((m, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    slug: m[1]!,
    kind: m[2]!,
    rarity: m[3]!,
    source: m[4]!,
    premium: m[5] === 'true',
    frame2d: m[6] === 'null' ? null : { animated: m[7], still: m[8] },
    rig2d: m[9] === 'null' ? null : { socket: m[10] },
    unlock: m[11] === 'null' ? null : { rule: m[11]!.slice(1, -1), target: Number(m[12]) },
    owned: m[4] === 'starter',
    acquiredAt: null,
    progress: null,
  }));
}

const raw = (over: Partial<RawWardrobeItem> = {}): RawWardrobeItem => ({
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'critic-eye-glasses',
  kind: 'accessory',
  rarity: 'rare',
  source: 'taste',
  premium: false,
  frame2d: null,
  rig2d: { socket: 'face', value: 'critic-eye-glasses' },
  unlock: { rule: 'rating4plus:count', target: 100 },
  owned: false,
  acquiredAt: null,
  progress: { current: 40, target: 100, remaining: 60 },
  ...over,
});

const item = (over: Partial<RawWardrobeItem> = {}) => toWardrobeItems([raw(over)])[0]!;

const loadout = (over: Partial<PublicLoadout> = {}): PublicLoadout => ({ ...DEFAULT_LOADOUT, ...over });

describe('Ruang Ganti: katalog', () => {
  const all = toWardrobeItems(seed());

  it('30 item katalog v1 kebaca dan nggak ada yang kebuang', () => {
    expect(seed()).toHaveLength(30);
    expect(all).toHaveLength(30);
  });

  it('tiap item masuk tab yang ada (selain tab PFP)', () => {
    for (const i of all) expect(TABS).toContain(i.kind);
    expect(all.some((i) => (i.kind as string) === 'pfp')).toBe(false);
  });

  it('semua dekorasi punya bingkai valid, file-nya ada di public/', () => {
    const decos = all.filter((i) => i.kind === 'decoration');
    expect(decos.length).toBeGreaterThan(0);
    for (const d of decos) {
      expect(d.frame, d.slug).not.toBeNull();
      expect(existsSync(join(root, 'public', d.frame!.animated)), d.frame!.animated).toBe(true);
      expect(existsSync(join(root, 'public', d.frame!.still)), d.frame!.still).toBe(true);
    }
  });

  it('aksesori punya soket; item non-aksesori nggak', () => {
    for (const i of all) {
      if (i.kind === 'accessory') expect(ACCESSORY_SOCKETS).toContain(i.socket);
      else expect(i.socket).toBeNull();
    }
  });

  it('tiap item selera punya teks syarat (rule dikenal semua)', () => {
    for (const i of all.filter((x) => x.source === 'taste')) expect(unlockSpec(i), i.slug).not.toBeNull();
  });

  it('tiap item punya nama di en dan id', () => {
    const get = (m: unknown, key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], m);
    for (const i of all) {
      expect(typeof get(en, itemKey(i.slug)), i.slug).toBe('string');
      expect(typeof get(id, itemKey(i.slug)), i.slug).toBe('string');
    }
  });

  it('slot default loadout = item starter di katalog', () => {
    const slugs = new Set(all.filter((i) => i.source === 'starter').map((i) => i.slug));
    for (const k of ['hair', 'outfit', 'pose', 'backdrop'] as const) expect(slugs.has(DEFAULT_LOADOUT[k])).toBe(true);
  });

  it('warna kulit default ada di preset', () => expect(SKIN_TONES).toContain(DEFAULT_LOADOUT.skinTone));
});

describe('Ruang Ganti: toWardrobeItems', () => {
  it('buang kind / slug aneh dan aksesori tanpa soket', () => {
    const out = toWardrobeItems([
      raw({ kind: 'pfp' }),
      raw({ kind: 'weapon' }),
      raw({ slug: 'Bad Slug' }),
      raw({ slug: '../x' }),
      raw({ rig2d: { socket: 'tail' } }),
      raw({ rig2d: null }),
      raw(),
    ]);
    expect(out.map((i) => i.slug)).toEqual(['critic-eye-glasses']);
  });

  it('premium menang atas source; source asing jadi starter; rarity asing jadi common', () => {
    expect(item({ premium: true, source: 'taste' }).source).toBe('premium');
    expect(item({ source: 'shop' }).source).toBe('starter');
    expect(item({ source: 'duo' }).source).toBe('duo');
    expect(item({ rarity: 'legendary' }).rarity).toBe('legendary');
    expect(item({ rarity: 'mythic' }).rarity).toBe('common');
  });

  it('bingkai cuma buat dekorasi dari folder publik kita', () => {
    const frame = { animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' };
    expect(item({ kind: 'decoration', slug: 'film-strip', rig2d: null, frame2d: frame }).frame).toEqual(frame);
    expect(item({ kind: 'hair', slug: 'bob', rig2d: null, frame2d: frame }).frame).toBeNull();
    expect(decorationFrame({ animated: 'https://evil.example/x.webp', still: '/items/frames/a.webp' })).toBeNull();
    expect(decorationFrame({ animated: '/items/frames/../../x.webp', still: '/items/frames/a.webp' })).toBeNull();
    expect(decorationFrame({ animated: '/items/frames/a.png', still: '/items/frames/a.webp' })).toBeNull();
    expect(decorationFrame('/items/frames/a.webp')).toBeNull();
    expect(decorationFrame(null)).toBeNull();
  });

  it('produk ditempel per itemId (harga cuma buat tampilan)', () => {
    const it0 = toWardrobeItems([raw({ premium: true })], [{ sku: 'velvet', itemId: raw().id, priceCents: 299, currency: 'USD' }])[0]!;
    expect(it0.product).toEqual({ sku: 'velvet', priceCents: 299, currency: 'USD' });
    expect(toWardrobeItems([raw()], [{ sku: 'x', itemId: 'lain', priceCents: 1, currency: 'USD' }])[0]!.product).toBeNull();
  });
});

describe('Ruang Ganti: slot, pasang, lepas', () => {
  it('slot = kind, aksesori = soket', () => {
    expect(slotFor({ kind: 'hair', socket: null })).toBe('hair');
    expect(slotFor({ kind: 'aura', socket: null })).toBe('aura');
    expect(slotFor({ kind: 'decoration', socket: null })).toBe('decoration');
    expect(slotFor({ kind: 'accessory', socket: 'head' })).toBe('head');
    expect(isMainSlot('hair')).toBe(true);
    expect(isMainSlot('decoration')).toBe(false);
    expect(isMainSlot('face')).toBe(false);
  });

  it('pasang nggak ngubah objek asli dan masuk slot yang benar', () => {
    const base = loadout();
    const frozen = JSON.stringify(base);
    const a = wear(base, { kind: 'hair', socket: null, slug: 'bob' });
    const b = wear(a, { kind: 'accessory', socket: 'face', slug: 'critic-eye-glasses' });
    const c = wear(b, { kind: 'decoration', socket: null, slug: 'film-strip' });
    const d = wear(c, { kind: 'aura', socket: null, slug: 'rose-petals' });
    expect(JSON.stringify(base)).toBe(frozen);
    expect(d.hair).toBe('bob');
    expect(d.equipped).toEqual({ face: 'critic-eye-glasses', aura: 'rose-petals' });
    expect(d.decoration).toBe('film-strip');
    expect(isWorn({ kind: 'accessory', socket: 'face', slug: 'critic-eye-glasses' }, d)).toBe(true);
    expect(isWorn({ kind: 'accessory', socket: 'head', slug: 'critic-eye-glasses' }, d)).toBe(false);
    expect(wornSlug(d, 'head')).toBeNull();
  });

  it('lepas: slot wajib balik ke default, slot opsional kosong (sama dengan equip_item null)', () => {
    const full = loadout({ hair: 'bob', outfit: 'hoodie', decoration: 'film-strip', equipped: { face: 'critic-eye-glasses', aura: 'rose-petals' } });
    expect(takeOff(full, 'hair').hair).toBe(DEFAULT_LOADOUT.hair);
    expect(takeOff(full, 'outfit').outfit).toBe(DEFAULT_LOADOUT.outfit);
    expect(takeOff(full, 'decoration').decoration).toBeNull();
    expect(takeOff(full, 'aura').equipped).toEqual({ face: 'critic-eye-glasses' });
    expect(takeOff(full, 'face').equipped).toEqual({ aura: 'rose-petals' });
    expect(full.equipped).toEqual({ face: 'critic-eye-glasses', aura: 'rose-petals' });
  });

  it('slot di UI = slot yang diterima POST /api/me/loadout', () => {
    const src = readFileSync(join(root, 'app', 'api', 'me', 'loadout', 'route.ts'), 'utf8');
    const m = /const SLOTS = \[([^\]]+)\]/.exec(src);
    const apiSlots = m![1]!.split(',').map((s) => s.trim().replace(/'/g, ''));
    const uiSlots = new Set<string>(['hair', 'outfit', 'pose', 'backdrop', 'decoration', 'aura', ...ACCESSORY_SOCKETS]);
    expect(new Set(apiSlots)).toEqual(uiSlots);
  });
});

describe('Ruang Ganti: optimistic per slot', () => {
  const pfp = { kind: 'upload' as const, url: 'https://x.supabase.co/storage/v1/object/public/pfp/u/new.webp' };

  it('cuma slot yang diubah yang diambil; PFP, kulit, dan slot lain nggak ketimpa snapshot lama', () => {
    const stale = loadout({ hair: 'bob', equipped: { head: 'director-cap' }, decoration: null });
    // Sementara itu PFP baru disimpan + warna kulit + kacamata dipasang.
    const now0 = loadout({ hair: 'curly', pfp, skinTone: '#8A5233', equipped: { head: 'director-cap', face: 'round-glasses' } });
    const rolled = withSlotFrom(now0, stale, 'hair');
    expect(rolled).toMatchObject({ hair: 'bob', pfp, skinTone: '#8A5233', equipped: { head: 'director-cap', face: 'round-glasses' } });
  });

  it('soket: ambil / hapus cuma soket itu; dekorasi null ikut', () => {
    const base = loadout({ equipped: { head: 'director-cap', face: 'round-glasses' }, decoration: 'film-strip' });
    expect(withSlotFrom(base, loadout({ equipped: {} }), 'face').equipped).toEqual({ head: 'director-cap' });
    expect(withSlotFrom(base, loadout({ equipped: { face: 'star-shades' } }), 'face').equipped).toEqual({ head: 'director-cap', face: 'star-shades' });
    expect(withSlotFrom(base, loadout({ decoration: null }), 'decoration').decoration).toBeNull();
    expect(withSlotFrom(base, loadout({}), 'outfit').outfit).toBe(DEFAULT_LOADOUT.outfit);
  });

  it('pasang/lepas di WardrobeView lewat update fungsional per slot (bukan setLoadout(before) / loadout server utuh)', () => {
    const src = readFileSync(join(root, 'components', 'identity', 'WardrobeView.tsx'), 'utf8');
    expect(src).not.toMatch(/setLoadout\(before\)/);
    expect(src).not.toMatch(/setLoadout\(\{\s*\.\.\.res\.data\.loadout/);
    expect(src).toMatch(/setLoadout\(\(l\) => withSlotFrom\(l, before, slot\)\)/);
    expect(src).toMatch(/setLoadout\(\(l\) => withSlotFrom\(l, res\.data\.loadout, slot\)\)/);
  });
});

describe('B6: harga per mata uang', () => {
  it('pembagi dari jumlah desimal resmi mata uang, bukan /100 tetap', () => {
    expect(priceAmount(299, 'USD')).toBe(2.99);
    expect(priceAmount(500, 'JPY')).toBe(500);
    expect(priceAmount(1500, 'KWD')).toBe(1.5);
    expect(priceAmount(15000, 'IDR')).toBe(150);
    expect(priceAmount(null, 'USD')).toBeNull();
    expect(priceAmount(299, null)).toBeNull();
    expect(priceAmount(299, 'NOPE!')).toBeNull();
    expect(priceAmount(Number.NaN, 'USD')).toBeNull();
  });
});

describe('Ruang Ganti: syarat & urutan', () => {
  it('syarat dari rule A5', () => {
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'genre:27:watched', target: 50 } })).toEqual({ key: 'genre', count: 50, genre: 'horror' });
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'rating4plus:count', target: 100 } })).toEqual({ key: 'rating4plus', count: 100 });
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'decades:distinct', target: 6 } })).toEqual({ key: 'decades', count: 6 });
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'week:watched:max', target: 7 } })).toEqual({ key: 'week', count: 7 });
    expect(unlockSpec({ source: 'duo', unlock: null })).toEqual({ key: 'duo' });
    expect(unlockSpec({ source: 'premium', unlock: { rule: 'genre:27:watched', target: 5 } })).toEqual({ key: 'premium' });
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'genre:999999:watched', target: 5 } })).toBeNull();
    expect(unlockSpec({ source: 'taste', unlock: { rule: 'mystery', target: 5 } })).toBeNull();
    expect(unlockSpec({ source: 'starter', unlock: null })).toBeNull();
  });

  it('persen progres dibulatkan ke bawah dan dijepit 0..100', () => {
    expect(progressPercent(null)).toBe(0);
    expect(progressPercent({ current: 49, target: 50, remaining: 1 })).toBe(98);
    expect(progressPercent({ current: 99.9, target: 100, remaining: 1 })).toBe(99);
    expect(progressPercent({ current: 120, target: 100, remaining: 0 })).toBe(100);
    expect(progressPercent({ current: 5, target: 0, remaining: 0 })).toBe(0);
  });

  it('grid: punya dulu (default paling depan), lalu yang paling dekat kebuka, lalu kelangkaan', () => {
    const list: WardrobeItem[] = [
      item({ id: 'a', slug: 'far', owned: false, progress: { current: 1, target: 100, remaining: 99 } }),
      item({ id: 'b', slug: 'near', owned: false, progress: { current: 90, target: 100, remaining: 10 } }),
      item({ id: 'c', slug: 'mine', owned: true, progress: null }),
      item({ id: 'd', slug: 'epic-locked', owned: false, rarity: 'epic', progress: null }),
      item({ id: 'e', slug: 'common-locked', owned: false, rarity: 'common', progress: null }),
      { ...item({ id: 'f', kind: 'hair', slug: 'default', rig2d: null, owned: true }), kind: 'accessory', socket: 'face' },
    ];
    expect(sortForTab(list).map((i) => i.slug)).toEqual(['default', 'mine', 'near', 'far', 'common-locked', 'epic-locked']);
    expect(list[0]!.slug).toBe('far');
  });

  it('tab PFP nggak punya item; tab lain cuma kind-nya', () => {
    const all = toWardrobeItems(seed());
    expect(itemsInTab(all, 'pfp')).toEqual([]);
    expect(itemsInTab(all, 'hair').every((i) => i.kind === 'hair')).toBe(true);
    expect(itemsInTab(all, 'hair')[0]!.slug).toBe(DEFAULT_LOADOUT.hair);
  });
});

describe('Ruang Ganti: upload PFP', () => {
  it('batas client = batas server', () => expect(PFP_UPLOAD.maxBytes).toBe(PFP_MAX_BYTES));

  it('tolak bukan gambar & kegedean, terima JPEG/PNG/WebP', () => {
    expect(pfpFileProblem({ size: 1000, type: 'image/jpeg' })).toBeNull();
    expect(pfpFileProblem({ size: 1000, type: 'image/png' })).toBeNull();
    expect(pfpFileProblem({ size: PFP_MAX_BYTES, type: 'image/webp' })).toBeNull();
    expect(pfpFileProblem({ size: PFP_MAX_BYTES + 1, type: 'image/webp' })).toBe('too_large');
    expect(pfpFileProblem({ size: 1000, type: 'image/gif' })).toBe('not_image');
    expect(pfpFileProblem({ size: 1000, type: 'image/svg+xml' })).toBe('not_image');
    expect(pfpFileProblem({ size: 1000, type: '' })).toBe('not_image');
  });
});

describe('B6: balik dari checkout', () => {
  const now = Date.parse('2026-12-10T10:00:00Z');
  it('cuma entitlement aktif yang baru dikasih (30 menit) yang dianggap pembayaran ini', () => {
    expect(hasFreshEntitlement([], now)).toBe(false);
    expect(hasFreshEntitlement([{ sku: 'v', status: 'active', granted_at: '2026-12-10T09:50:00Z' }], now)).toBe(true);
    expect(hasFreshEntitlement([{ sku: 'v', status: 'active', granted_at: '2026-12-10T09:00:00Z' }], now)).toBe(false);
    expect(hasFreshEntitlement([{ sku: 'v', status: 'refunded', granted_at: '2026-12-10T09:59:00Z' }], now)).toBe(false);
    expect(hasFreshEntitlement([{ sku: 'v', status: 'active', granted_at: 'bukan tanggal' }], now)).toBe(false);
  });

  it('SKU yang dibeli diketahui: cuma entitlement aktif buat SKU ITU (pembelian lain yang baru nggak dihitung, tanpa jam client)', () => {
    const list = [
      { sku: 'other-frame', status: 'active', granted_at: '2026-12-10T09:59:00Z' },
      { sku: 'velvet', status: 'refunded', granted_at: '2026-12-10T09:59:00Z' },
    ];
    expect(hasFreshEntitlement(list, now, 'velvet')).toBe(false);
    expect(hasFreshEntitlement([...list, { sku: 'velvet', status: 'active', granted_at: '2026-12-10T09:59:00Z' }], now, 'velvet')).toBe(true);
    // Jam client melenceng jauh tetap aman: yang dicek SKU + status dari server.
    expect(hasFreshEntitlement([{ sku: 'velvet', status: 'active', granted_at: '2026-12-09T01:00:00Z' }], now, 'velvet')).toBe(true);
    // SKU nggak diketahui → cadangan lama (entitlement aktif apa pun < 30 menit).
    expect(hasFreshEntitlement(list, now, null)).toBe(true);
  });

  it('SKU disimpan per tab sebelum ke Polar; storage diblokir / isi aneh = cadangan, nggak error', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    rememberCheckoutSku('velvet-curtain', storage);
    expect(mem.get(CHECKOUT_SKU_KEY)).toBe('velvet-curtain');
    expect(pendingCheckoutSku(storage)).toBe('velvet-curtain');
    clearCheckoutSku(storage);
    expect(pendingCheckoutSku(storage)).toBeNull();
    mem.set(CHECKOUT_SKU_KEY, '<img src=x>');
    expect(pendingCheckoutSku(storage)).toBeNull();
    mem.set(CHECKOUT_SKU_KEY, 'a'.repeat(61));
    expect(pendingCheckoutSku(storage)).toBeNull();
    const broken = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(() => rememberCheckoutSku('velvet', broken)).not.toThrow();
    expect(pendingCheckoutSku(broken)).toBeNull();
    expect(() => clearCheckoutSku(broken)).not.toThrow();
    expect(pendingCheckoutSku(null)).toBeNull();
  });

  it('SKU dicatat sebelum pindah ke checkout; lab /styleguide nggak pernah manggil checkout', () => {
    const src = readFileSync(join(root, 'components', 'identity', 'WardrobeView.tsx'), 'utf8');
    const onBuy = src.slice(src.indexOf('const onBuy'), src.indexOf('const onUnlock'));
    expect(onBuy.indexOf('rememberCheckoutSku(')).toBeGreaterThan(-1);
    expect(onBuy.indexOf('rememberCheckoutSku(')).toBeLessThan(onBuy.indexOf('location.assign'));
    expect(onBuy.indexOf('if (fixture)')).toBeLessThan(onBuy.indexOf("'/api/billing/checkout'"));
    // Banner balik-dari-checkout disimpan lokal, biar nggak ilang pas ?checkout_id dibuang dari URL.
    expect(src).toMatch(/useState\(checkoutReturn\)/);
    // Balik dari Polar lewat bfcache: tombol beli nggak nyangkut.
    expect(src).toMatch(/e\.persisted\) \{\s*setBuying\(false\);\s*setPackBusy\(null\);[\s\S]*addEventListener\('pageshow'/);
  });

  it('status bayar nggak dibaca dari URL (cuma checkout_id sebagai pemicu)', () => {
    const src = readFileSync(join(root, 'components', 'identity', 'CheckoutReturn.tsx'), 'utf8');
    expect(src).not.toMatch(/useSearchParams|location\.search|searchParams/);
    expect(src).toMatch(/\/api\/billing\/status/);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Render (tanpa browser)
// ---------------------------------------------------------------------------------------------------------------

function render(el: ReactElement, locale: 'en' | 'id' = 'en'): string {
  // Tipe props provider wajib `children`, tapi lint minta children lewat argumen ketiga createElement.
  const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
  return renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));
}

const noop = () => {};
const info = (it0: WardrobeItem, over: Partial<ComponentProps<typeof ItemInfo>> = {}) =>
  render(createElement(ItemInfo, { item: it0, worn: false, busy: false, billingEnabled: false, buying: false, onWear: noop, onTakeOff: noop, onBuy: noop, ...over }));

describe('B5/B6: render', () => {
  it('bingkai dekorasi punya versi diam buat reduced motion (tanpa JS)', () => {
    const frame = { animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' };
    const html = renderToStaticMarkup(createElement(AvatarWithDecoration, { pfpUrl: null, look: DEFAULT_LOADOUT, frame, label: 'PFP' }));
    expect(html).toContain('media="(prefers-reduced-motion: reduce)"');
    expect(html).toContain('srcSet="/items/frames/film-strip-still.webp"');
    expect(html).toContain('role="img"');
    const still = renderToStaticMarkup(createElement(AvatarWithDecoration, { pfpUrl: null, look: DEFAULT_LOADOUT, frame, still: true }));
    expect(still).not.toContain('film-strip.webp"');
    expect(still).toContain('aria-hidden="true"');
  });

  it('item kekunci: syarat + progressbar + sisa, tanpa tombol pakai', () => {
    const html = info(item());
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="40"');
    expect(html).not.toContain(en.wardrobe.wear + '</');
  });

  it('item premium: tombol beli cuma kalau billing nyala dan ada produk; harga diformat locale', () => {
    const premium = toWardrobeItems([raw({ premium: true, source: 'shop', unlock: null, progress: null })], [{ sku: 'velvet', itemId: raw().id, priceCents: 299, currency: 'USD' }])[0]!;
    expect(info(premium)).toContain(en.wardrobe.notOnSale);
    expect(info(premium, { billingEnabled: true })).toContain('$2.99');
    const noProduct = { ...premium, product: null };
    expect(info(noProduct, { billingEnabled: true })).toContain(en.wardrobe.notOnSale);
  });

  it('harga JPY (tanpa desimal) nggak dibagi 100', () => {
    const premium = toWardrobeItems([raw({ premium: true, source: 'shop', unlock: null, progress: null })], [{ sku: 'velvet', itemId: raw().id, priceCents: 500, currency: 'JPY' }])[0]!;
    const html = info(premium, { billingEnabled: true });
    expect(html).toMatch(/[¥￥]500/);
    expect(html).not.toMatch(/[¥￥]5(?!00)/);
  });

  it('kotak item: aria-pressed cuma buat slot opsional (bisa dilepas); slot wajib = "Dipakai" di nama', () => {
    const tile = (it0: WardrobeItem, worn: boolean) =>
      render(createElement(ItemTile, { item: it0, loadout: DEFAULT_LOADOUT, signatureColor: null, worn, selected: false, busy: false, onPick: noop }));
    const hair = toWardrobeItems([raw({ kind: 'hair', slug: 'bob', rig2d: null, source: 'starter', unlock: null, progress: null, owned: true })])[0]!;
    const wornHair = tile(hair, true);
    expect(wornHair).not.toContain('aria-pressed');
    expect(wornHair).toContain(`>${en.item.bob}, ${en.wardrobe.wearing}<`);
    const glasses = item({ owned: true, progress: null });
    expect(tile(glasses, true)).toContain('aria-pressed="true"');
    expect(tile(glasses, false)).toContain('aria-pressed="false"');
    // Kekunci = tombol biasa (klik = coba), bukan toggle.
    expect(tile(item(), false)).not.toContain('aria-pressed');
  });

  it('dipakai di slot wajib = keterangan, di slot opsional = tombol lepas', () => {
    const hair = toWardrobeItems([raw({ kind: 'hair', slug: 'bob', rig2d: null, source: 'starter', unlock: null, progress: null, owned: true })])[0]!;
    expect(info(hair, { worn: true })).toContain(en.wardrobe.wearing);
    expect(info(hair, { worn: true })).not.toContain(`>${en.wardrobe.takeOff}<`);
    const glasses = item({ owned: true, progress: null });
    expect(info(glasses, { worn: true })).toContain(en.wardrobe.takeOff);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Loader profil publik
// ---------------------------------------------------------------------------------------------------------------

const profiles = new Map<string, PublicProfile>();
const catalogRows: { slug: string; rarity: string; source: string; premium: boolean; frame2d: unknown }[] = [];
const queried: string[][] = [];

vi.mock('server-only', () => ({}));
vi.mock('@/lib/profile/public.server', () => ({ publicProfile: async (u: string) => profiles.get(u.toLowerCase()) ?? null }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({
        in: async (_col: string, slugs: string[]) => {
          queried.push(slugs);
          return { data: catalogRows.filter((r) => slugs.includes(r.slug)), error: null };
        },
      }),
    }),
  }),
}));

const { loadProfile } = await import('@/app/[locale]/_lib/profile.server');

function profile(over: Partial<PublicProfile> = {}): PublicProfile {
  return {
    username: 'rosa',
    verified: true,
    signatureColor: '#198294',
    loadout: loadout({ decoration: 'film-strip' }),
    top4: [],
    persona: 'eclectic',
    badges: ['verified', 'ghibli-guardian-cardigan', 'horror-gremlin-hoodie', 'film-strip'],
    ...over,
  } as PublicProfile;
}

describe('B5: loader profil publik', () => {
  beforeEach(() => {
    profiles.clear();
    queried.length = 0;
    catalogRows.length = 0;
    catalogRows.push(
      { slug: 'film-strip', rarity: 'common', source: 'starter', premium: false, frame2d: { animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' } },
      { slug: 'velvet-curtain', rarity: 'epic', source: 'shop', premium: true, frame2d: { animated: '/items/frames/velvet-curtain.webp', still: '/items/frames/velvet-curtain-still.webp' } },
      { slug: 'ghibli-guardian-cardigan', rarity: 'rare', source: 'taste', premium: false, frame2d: null },
      { slug: 'horror-gremlin-hoodie', rarity: 'epic', source: 'taste', premium: false, frame2d: null },
    );
  });

  it('username nggak ada / belum verified = null (404)', async () => {
    expect(await loadProfile('nobody')).toBeNull();
    expect(queried).toEqual([]);
  });

  it('bingkai non-premium ikut; badge cuma item selera/duo, urut dari paling langka', async () => {
    profiles.set('rosa', profile());
    const p = (await loadProfile('rosa'))!;
    expect(p.frame).toEqual({ animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' });
    expect(p.badgeItems).toEqual([
      { slug: 'horror-gremlin-hoodie', rarity: 'epic', source: 'taste' },
      { slug: 'ghibli-guardian-cardigan', rarity: 'rare', source: 'taste' },
    ]);
    expect(queried[0]).not.toContain('verified');
  });

  it('bingkai premium nggak tampil di profil publik (asetnya privat)', async () => {
    profiles.set('rosa', profile({ loadout: loadout({ decoration: 'velvet-curtain' }) }));
    expect((await loadProfile('rosa'))!.frame).toBeNull();
  });

  it('tanpa dekorasi & badge = nggak nanya katalog sama sekali', async () => {
    profiles.set('rosa', profile({ loadout: loadout(), badges: ['verified'] }));
    const p = (await loadProfile('rosa'))!;
    expect(p.frame).toBeNull();
    expect(p.badgeItems).toEqual([]);
    expect(queried).toEqual([]);
  });
});
