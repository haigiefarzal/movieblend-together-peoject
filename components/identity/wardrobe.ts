import { genreSlug } from '@/lib/tmdb/genres';
import type { CostumeTrial } from '@/lib/items/trial';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';
import type { Socket } from '@/lib/types';
import { FILMS } from './films';

/**
 * Logika murni Ruang Ganti (B5): item → tab & slot, pasang/lepas di loadout (buat preview & optimistic update),
 * teks syarat unlock, validasi bingkai dekorasi. Yang nentuin boleh/nggak tetap server (`equip_item`).
 */

/** `film` = koleksi kostum film (outfit, aksesori, latar dari film; docs/film-costumes.md). Tab lain nggak ikut nampilin item film. */
export const TABS = ['film', 'hair', 'outfit', 'accessory', 'aura', 'pose', 'backdrop', 'pfp', 'decoration'] as const;
export type WardrobeTab = (typeof TABS)[number];

/** Soket aksesori (kind `accessory`). `aura` dipisah karena punya tab sendiri. */
export const ACCESSORY_SOCKETS = ['head', 'face', 'back', 'handL', 'handR', 'feet'] as const;
export type AccessorySocket = (typeof ACCESSORY_SOCKETS)[number];
/** Sama dengan SLOTS di POST /api/me/loadout. */
export type Slot = 'hair' | 'outfit' | 'pose' | 'backdrop' | 'decoration' | 'aura' | AccessorySocket;
const MAIN_SLOTS = ['hair', 'outfit', 'pose', 'backdrop'] as const;
type MainSlot = (typeof MAIN_SLOTS)[number];

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
/** Warna permata kelangkaan: turunan terang dari warna logo (kontras ≥ 3:1 di atas arang; ikon, bukan teks). */
export const RARITY_GEM: Record<Rarity, string> = { common: '#B7BBC2', rare: '#5FC0CF', epic: '#D98AC4', legendary: '#F2A65A' };
export type Source = 'starter' | 'taste' | 'duo' | 'premium' | 'film';

export interface DecorationFrame {
  animated: string;
  still: string;
}

/** Item yang dikirim ke client (sudah divalidasi & dipangkas dari katalog server). */
export interface WardrobeItem {
  id: string;
  slug: string;
  kind: Exclude<WardrobeTab, 'pfp' | 'film'>;
  rarity: Rarity;
  source: Source;
  premium: boolean;
  /** Soket aksesori (cuma kind `accessory`). */
  socket: AccessorySocket | null;
  frame: DecorationFrame | null;
  unlock: { rule: string; target: number } | null;
  owned: boolean;
  /** Boleh dipasang sekarang (dimiliki, atau kostum film selama trial). Server tetap yang mutusin. */
  wearable: boolean;
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
  /** Produk toko (cuma item premium yang dijual). Harga buat tampilan; yang ditagih tetap dari Polar. */
  product: { sku: string; priceCents: number | null; currency: string | null } | null;
  /** Harga koin (kostum film). Yang motong saldo tetap database (`buy_item_with_coins`). */
  priceCoins: number | null;
  /** slug film (cuma koleksi film yang dikenal di `FILMS`), mis. `fight-club`. */
  film: string | null;
  tmdbId: number | null;
}

/** Paket koin (produk Polar tanpa item). Harga cuma tampilan. */
export interface CoinPack {
  sku: string;
  coins: number;
  priceCents: number | null;
  currency: string | null;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FRAME_PATH = /^\/items\/frames\/[a-z0-9]+(-[a-z0-9]+)*\.webp$/;
const KINDS = new Set<string>(TABS.filter((t) => t !== 'pfp' && t !== 'film'));
const RARITIES = new Set<string>(['common', 'rare', 'epic', 'legendary']);

/** Bingkai dekorasi cuma dari folder publik kita (frame2d di katalog). Selain itu null. */
export function decorationFrame(raw: unknown): DecorationFrame | null {
  if (!raw || typeof raw !== 'object') return null;
  const { animated, still } = raw as { animated?: unknown; still?: unknown };
  if (typeof animated !== 'string' || typeof still !== 'string') return null;
  return FRAME_PATH.test(animated) && FRAME_PATH.test(still) ? { animated, still } : null;
}

export interface RawWardrobeItem {
  id: string;
  slug: string;
  kind: string;
  rarity: string;
  source: string;
  premium: boolean;
  frame2d: unknown;
  rig2d: unknown;
  unlock: { rule: string; target: number } | null;
  owned: boolean;
  /** Dari `wardrobeFor`; nggak ada = sama dengan owned. */
  wearable?: boolean;
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
  priceCoins?: number | null;
  collection?: string | null;
  film?: string | null;
  tmdbId?: number | null;
}

/** Katalog server → item client. Item dengan kind/slug aneh dibuang (nggak bisa dipasang juga). */
export function toWardrobeItems(
  raw: readonly RawWardrobeItem[],
  products: readonly { sku: string; itemId: string; priceCents: number | null; currency: string | null }[] = [],
): WardrobeItem[] {
  const productOf = new Map(products.map((p) => [p.itemId, p]));
  const out: WardrobeItem[] = [];
  for (const i of raw) {
    if (!KINDS.has(i.kind) || !SLUG.test(i.slug)) continue;
    const kind = i.kind as WardrobeItem['kind'];
    const socketRaw = (i.rig2d as { socket?: unknown } | null)?.socket;
    const socket = kind === 'accessory' && (ACCESSORY_SOCKETS as readonly unknown[]).includes(socketRaw) ? (socketRaw as AccessorySocket) : null;
    if (kind === 'accessory' && !socket) continue;
    const p = productOf.get(i.id);
    // Koleksi film cuma kalau filmnya dikenal (judul + tahun ada di FILMS); selain itu dibuang, biar nggak nyasar ke tab lain.
    const film = i.collection === 'film' ? (i.film && Object.hasOwn(FILMS, i.film) ? i.film : null) : null;
    if (i.collection === 'film' && !film) continue;
    const source: Source = film ? 'film' : i.premium ? 'premium' : i.source === 'taste' || i.source === 'duo' ? i.source : 'starter';
    const priceCoins = typeof i.priceCoins === 'number' && Number.isInteger(i.priceCoins) && i.priceCoins > 0 ? i.priceCoins : null;
    out.push({
      id: i.id,
      slug: i.slug,
      kind,
      rarity: (RARITIES.has(i.rarity) ? i.rarity : 'common') as Rarity,
      source,
      premium: i.premium,
      socket,
      frame: kind === 'decoration' ? decorationFrame(i.frame2d) : null,
      unlock: i.unlock,
      owned: i.owned,
      wearable: i.owned || (film !== null && i.wearable === true),
      acquiredAt: i.acquiredAt,
      progress: i.progress,
      product: p ? { sku: p.sku, priceCents: p.priceCents, currency: p.currency } : null,
      priceCoins,
      film,
      tmdbId: film && typeof i.tmdbId === 'number' && i.tmdbId > 0 ? i.tmdbId : null,
    });
  }
  return out;
}

export function slotFor(item: Pick<WardrobeItem, 'kind' | 'socket'>): Slot {
  if (item.kind === 'accessory') return item.socket ?? 'face';
  return item.kind;
}

/** Slot wajib (selalu ada isinya): lepas = balik ke default. */
export const isMainSlot = (slot: Slot): slot is MainSlot => (MAIN_SLOTS as readonly string[]).includes(slot);

export function wornSlug(loadout: PublicLoadout, slot: Slot): string | null {
  if (isMainSlot(slot)) return loadout[slot];
  if (slot === 'decoration') return loadout.decoration;
  return loadout.equipped[slot as Socket] ?? null;
}

export function isWorn(item: Pick<WardrobeItem, 'kind' | 'socket' | 'slug'>, loadout: PublicLoadout): boolean {
  return wornSlug(loadout, slotFor(item)) === item.slug;
}

/** Loadout baru dengan item ini dipasang (preview / optimistic update). Nggak ngubah objek asli. */
export function wear(loadout: PublicLoadout, item: Pick<WardrobeItem, 'kind' | 'socket' | 'slug'>): PublicLoadout {
  const slot = slotFor(item);
  if (isMainSlot(slot)) return { ...loadout, [slot]: item.slug };
  if (slot === 'decoration') return { ...loadout, decoration: item.slug };
  return { ...loadout, equipped: { ...loadout.equipped, [slot]: item.slug } };
}

/** Lepas isi slot (slot wajib balik ke default, sama dengan `equip_item(slot, null)`). */
export function takeOff(loadout: PublicLoadout, slot: Slot): PublicLoadout {
  if (isMainSlot(slot)) return { ...loadout, [slot]: DEFAULT_LOADOUT[slot] };
  if (slot === 'decoration') return { ...loadout, decoration: null };
  const equipped = { ...loadout.equipped };
  delete equipped[slot as Socket];
  return { ...loadout, equipped };
}

export type UnlockSpec =
  | { key: 'genre'; count: number; genre: string }
  | { key: 'rating4plus' | 'decades' | 'week'; count: number }
  | { key: 'duo' }
  | { key: 'premium' }
  | null;

/** Syarat dapetin item (buat teks "Tonton 50 film horor"). Format rule = lib/items/unlock.ts. */
export function unlockSpec(item: Pick<WardrobeItem, 'source' | 'unlock'>): UnlockSpec {
  if (item.source === 'premium') return { key: 'premium' };
  if (item.source === 'duo') return { key: 'duo' };
  if (!item.unlock) return null;
  const { rule, target } = item.unlock;
  const genre = /^genre:(\d+):watched$/.exec(rule);
  if (genre) {
    const slug = genreSlug(Number(genre[1]));
    return slug ? { key: 'genre', count: target, genre: slug } : null;
  }
  if (rule === 'rating4plus:count') return { key: 'rating4plus', count: target };
  if (rule === 'decades:distinct') return { key: 'decades', count: target };
  if (rule === 'week:watched:max') return { key: 'week', count: target };
  return null;
}

/** Persen progres item selera, 0..100 (dibulatkan ke bawah biar "100%" cuma kalau beneran kebuka). */
export function progressPercent(p: WardrobeItem['progress']): number {
  if (!p || p.target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((p.current / p.target) * 100)));
}

/** Urutan di grid: yang dimiliki dulu, lalu yang paling dekat kebuka, lalu kelangkaan. */
const RARITY_ORDER: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
const DEFAULT_SLUGS = new Set<string>([DEFAULT_LOADOUT.hair, DEFAULT_LOADOUT.outfit, DEFAULT_LOADOUT.pose, DEFAULT_LOADOUT.backdrop]);
export function sortForTab(items: readonly WardrobeItem[]): WardrobeItem[] {
  return [...items].sort(
    (x, y) =>
      Number(y.owned) - Number(x.owned) ||
      Number(DEFAULT_SLUGS.has(y.slug)) - Number(DEFAULT_SLUGS.has(x.slug)) ||
      (x.owned ? 0 : progressPercent(y.progress) - progressPercent(x.progress)) ||
      RARITY_ORDER[x.rarity] - RARITY_ORDER[y.rarity],
  );
}

/** Tab tempat item tampil: koleksi film ngumpul di tab Film, sisanya per jenis. */
export const tabOf = (item: Pick<WardrobeItem, 'kind' | 'film'>): Exclude<WardrobeTab, 'pfp'> => (item.film ? 'film' : item.kind);

export function itemsInTab(items: readonly WardrobeItem[], tab: WardrobeTab): WardrobeItem[] {
  if (tab === 'pfp') return [];
  if (tab === 'film') return filmGroups(items).flatMap((g) => g.items);
  return sortForTab(items.filter((i) => tabOf(i) === tab));
}

const FILM_KIND_ORDER: Record<string, number> = { outfit: 0, hair: 1, accessory: 2, aura: 3, pose: 4, backdrop: 5, decoration: 6 };

/** Tab Film: dikelompokin per film (urutan `FILMS`), di dalamnya kostum dulu, lalu aksesori, lalu latar. */
export function filmGroups(items: readonly WardrobeItem[]): { film: string; tmdbId: number | null; items: WardrobeItem[] }[] {
  return Object.keys(FILMS)
    .map((film) => {
      const list = items
        .filter((i) => i.film === film)
        .sort((x, y) => (FILM_KIND_ORDER[x.kind] ?? 9) - (FILM_KIND_ORDER[y.kind] ?? 9) || RARITY_ORDER[y.rarity] - RARITY_ORDER[x.rarity] || x.slug.localeCompare(y.slug));
      return { film, tmdbId: list.find((i) => i.tmdbId)?.tmdbId ?? null, items: list };
    })
    .filter((g) => g.items.length > 0);
}

/**
 * Keadaan kostum film buat tombol & teks (tampilan aja; yang mutusin tetap database):
 * `owned` udah dibeli · `trial` gratis dipakai selama trial · `buy` saldo cukup · `short` saldo kurang · `unpriced` nggak dijual.
 */
export type CoinState = 'owned' | 'trial' | 'buy' | 'short' | 'unpriced';
export function coinState(item: Pick<WardrobeItem, 'owned' | 'wearable' | 'priceCoins'>, coins: number): CoinState {
  if (item.owned) return 'owned';
  if (item.wearable) return 'trial';
  if (item.priceCoins === null) return 'unpriced';
  return coins >= item.priceCoins ? 'buy' : 'short';
}

/** Paket koin terkecil yang nutup kekurangan (buat disorot di sheet top-up), atau paket terbesar kalau nggak ada yang cukup. */
export function suggestedPack(packs: readonly CoinPack[], missing: number): CoinPack | null {
  if (!packs.length) return null;
  const sorted = [...packs].sort((a, b) => a.coins - b.coins);
  return sorted.find((p) => p.coins >= missing) ?? sorted[sorted.length - 1]!;
}

/** Warna kulit preset (original, rentang terang → gelap). Default sama dengan DEFAULT_LOADOUT.skinTone. */
export const SKIN_TONES = ['#F3D2B6', '#E8BC97', '#D9A27A', '#C68863', '#A86B47', '#8A5233', '#6B3E26', '#4B2B1B'] as const;

/**
 * Upload PFP di client. `maxBytes` = cermin `PFP_MAX_BYTES` (lib/profile/pfp.ts, 4 MiB: body fungsi Vercel maks 4,5 MB);
 * server tetap ngecek. Foto di atas `shrinkAbove` dikecilin dulu di browser ke sisi terpanjang `maxSide` px (JPEG),
 * jadi foto HP 5–12 MB tetap bisa dipakai. Server tetap crop 512 px + buang EXIF.
 */
export const PFP_UPLOAD = {
  maxBytes: 4 * 1024 * 1024,
  shrinkAbove: 1.5 * 1024 * 1024,
  maxSide: 1024,
  types: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

export function pfpFileProblem(file: { size: number; type: string }): 'too_large' | 'not_image' | null {
  if (!(PFP_UPLOAD.types as readonly string[]).includes(file.type)) return 'not_image';
  if (file.size > PFP_UPLOAD.maxBytes) return 'too_large';
  return null;
}

/** Ukuran gambar setelah dikecilin biar sisi terpanjang <= `maxSide` (nggak pernah dibesarin, minimal 1 px). */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Mata uang yang satuan terkecilnya bukan 1/100 (ISO 4217, sama dengan cara prosesor pembayaran ngitung `amount`).
 * Sengaja nggak pakai `Intl...resolvedOptions().maximumFractionDigits`: itu jumlah desimal TAMPILAN versi CLDR, yang
 * beda dari ISO buat sebagian mata uang (mis. IDR: CLDR 0, ISO/prosesor 2), jadi harga bisa jadi 100× kegedean.
 */
const MINOR_DIGITS: Record<string, number> = {
  BIF: 0, CLP: 0, DJF: 0, GNF: 0, JPY: 0, KMF: 0, KRW: 0, MGA: 0, PYG: 0, RWF: 0, UGX: 0, VND: 0, VUV: 0, XAF: 0, XOF: 0, XPF: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
};

/**
 * Harga produk dalam satuan utama mata uang (buat `format.number(..., { style: 'currency' })`). `priceCents` di tabel
 * `products` = satuan terkecil mata uangnya (USD sen, JPY yen, KWD fils), jadi pembaginya ikut ISO 4217, bukan /100
 * tetap. Kode mata uang yang nggak dikenal Intl = null (harga nggak ditampilin).
 */
export function priceAmount(minorUnits: number | null, currency: string | null): number | null {
  if (minorUnits === null || !Number.isFinite(minorUnits) || !currency || !/^[A-Z]{3}$/.test(currency)) return null;
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency });
  } catch {
    return null;
  }
  return minorUnits / 10 ** (MINOR_DIGITS[currency] ?? 2);
}

/** Jeda cek status setelah balik dari checkout (ms, B6). Webhook Polar biasanya < 10 detik. */
export const CHECKOUT_POLL_MS = [0, 2000, 3000, 5000, 8000, 12000] as const;
/** Entitlement dianggap "baru" kalau dikasih dalam 30 menit terakhir. */
const FRESH_MS = 30 * 60 * 1000;

/** Baris GET /api/billing/status. */
export type Entitlement = { sku: string; status: string; granted_at: string };

/**
 * Pembelian yang ditunggu udah masuk? Status bayar selalu dari server, bukan dari URL balik checkout.
 * - `sku` diketahui (disimpan sebelum pindah ke Polar): harus ada entitlement AKTIF buat SKU itu. Nggak pakai jam client
 *   (bisa melenceng), dan checkout nolak SKU yang udah dimiliki, jadi entitlement aktif = pembelian ini.
 * - `sku` nggak diketahui (tab baru / storage diblokir): cadangan lama, entitlement aktif apa pun yang < 30 menit.
 */
export function hasFreshEntitlement(list: readonly Entitlement[], now = Date.now(), sku: string | null = null): boolean {
  if (sku) return list.some((e) => e.status === 'active' && e.sku === sku);
  return list.some((e) => e.status === 'active' && now - Date.parse(e.granted_at) < FRESH_MS);
}

/** Kunci sessionStorage buat SKU yang lagi dibeli (per tab, hilang pas tab ditutup). */
export const CHECKOUT_SKU_KEY = 'mb:checkout-sku';
/** Saldo koin sebelum beli paket koin (paket bisa dibeli berkali-kali, jadi "ada entitlement aktif" bukan tanda selesai). */
export const CHECKOUT_COINS_KEY = 'mb:checkout-coins';
/** Sama dengan constraint `products.sku` + zod checkout. */
const SKU_SHAPE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Simpan SKU sebelum pindah ke checkout. Storage diblokir (mode privat, dsb.) = diam aja, pakai cadangan. */
export function rememberCheckoutSku(sku: string, storage: Pick<Storage, 'setItem'> | null = safeSession()): void {
  try {
    storage?.setItem(CHECKOUT_SKU_KEY, sku);
  } catch {
    /* storage nggak bisa ditulis */
  }
}

/** Baca SKU yang lagi ditunggu (cuma bentuk yang wajar; isinya tetap dicocokin ke data server). */
export function pendingCheckoutSku(storage: Pick<Storage, 'getItem'> | null = safeSession()): string | null {
  try {
    const v = storage?.getItem(CHECKOUT_SKU_KEY) ?? null;
    return v && v.length <= 60 && SKU_SHAPE.test(v) ? v : null;
  } catch {
    return null;
  }
}

/** Hapus SKU (dan saldo awal paket koin) yang ditunggu (pembelian udah masuk). */
export function clearCheckoutSku(storage: Pick<Storage, 'removeItem'> | null = safeSession()): void {
  try {
    storage?.removeItem(CHECKOUT_SKU_KEY);
    storage?.removeItem(CHECKOUT_COINS_KEY);
  } catch {
    /* abaikan */
  }
}

/** Beli paket koin: simpan saldo sebelum pindah ke checkout. */
export function rememberCheckoutCoins(balance: number, storage: Pick<Storage, 'setItem'> | null = safeSession()): void {
  try {
    storage?.setItem(CHECKOUT_COINS_KEY, String(Math.trunc(balance)));
  } catch {
    /* storage nggak bisa ditulis */
  }
}

export function pendingCheckoutCoins(storage: Pick<Storage, 'getItem'> | null = safeSession()): number | null {
  try {
    const v = storage?.getItem(CHECKOUT_COINS_KEY) ?? null;
    return v !== null && /^-?\d{1,9}$/.test(v) ? Number(v) : null;
  } catch {
    return null;
  }
}

/**
 * Pembelian udah masuk? Paket koin (`coinsBefore` diketahui): saldo dari server naik dari saldo sebelum checkout.
 * Item: entitlement aktif buat SKU itu (`hasFreshEntitlement`).
 */
export function checkoutLanded(
  status: { entitlements: readonly Entitlement[]; coins?: number },
  sku: string | null,
  coinsBefore: number | null,
  now = Date.now(),
): boolean {
  if (coinsBefore !== null) return typeof status.coins === 'number' && status.coins > coinsBefore;
  return hasFreshEntitlement(status.entitlements, now, sku);
}

export type { CostumeTrial };

function safeSession(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Ambil isi satu slot dari `source` ke `target` (slot lain di `target` nggak disentuh). Buat optimistic update Ruang
 * Ganti: balikin / nerima cuma slot yang diubah, biar perubahan lain yang jalan barengan (PFP, warna kulit, slot lain)
 * nggak ketimpa snapshot lama.
 */
export function withSlotFrom(target: PublicLoadout, source: PublicLoadout, slot: Slot): PublicLoadout {
  const slug = wornSlug(source, slot);
  if (isMainSlot(slot)) return { ...target, [slot]: slug ?? DEFAULT_LOADOUT[slot] };
  if (slot === 'decoration') return { ...target, decoration: slug };
  const equipped = { ...target.equipped };
  if (slug) equipped[slot as Socket] = slug;
  else delete equipped[slot as Socket];
  return { ...target, equipped };
}
