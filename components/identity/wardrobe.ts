import { genreSlug } from '@/lib/tmdb/genres';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';
import type { Socket } from '@/lib/types';

/**
 * Logika murni Ruang Ganti (B5): item → tab & slot, pasang/lepas di loadout (buat preview & optimistic update),
 * teks syarat unlock, validasi bingkai dekorasi. Yang nentuin boleh/nggak tetap server (`equip_item`).
 */

export const TABS = ['hair', 'outfit', 'accessory', 'aura', 'pose', 'backdrop', 'pfp', 'decoration'] as const;
export type WardrobeTab = (typeof TABS)[number];

/** Soket aksesori (kind `accessory`). `aura` dipisah karena punya tab sendiri. */
export const ACCESSORY_SOCKETS = ['head', 'face', 'back', 'handL', 'handR', 'feet'] as const;
export type AccessorySocket = (typeof ACCESSORY_SOCKETS)[number];
/** Sama dengan SLOTS di POST /api/me/loadout. */
export type Slot = 'hair' | 'outfit' | 'pose' | 'backdrop' | 'decoration' | 'aura' | AccessorySocket;
const MAIN_SLOTS = ['hair', 'outfit', 'pose', 'backdrop'] as const;
type MainSlot = (typeof MAIN_SLOTS)[number];

export type Rarity = 'common' | 'rare' | 'epic';
export type Source = 'starter' | 'taste' | 'duo' | 'premium';

export interface DecorationFrame {
  animated: string;
  still: string;
}

/** Item yang dikirim ke client (sudah divalidasi & dipangkas dari katalog server). */
export interface WardrobeItem {
  id: string;
  slug: string;
  kind: Exclude<WardrobeTab, 'pfp'>;
  rarity: Rarity;
  source: Source;
  premium: boolean;
  /** Soket aksesori (cuma kind `accessory`). */
  socket: AccessorySocket | null;
  frame: DecorationFrame | null;
  unlock: { rule: string; target: number } | null;
  owned: boolean;
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
  /** Produk toko (cuma item premium yang dijual). Harga buat tampilan; yang ditagih tetap dari Polar. */
  product: { sku: string; priceCents: number | null; currency: string | null } | null;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FRAME_PATH = /^\/items\/frames\/[a-z0-9]+(-[a-z0-9]+)*\.webp$/;
const KINDS = new Set<string>(TABS.filter((t) => t !== 'pfp'));
const RARITIES = new Set<string>(['common', 'rare', 'epic']);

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
  acquiredAt: string | null;
  progress: { current: number; target: number; remaining: number } | null;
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
    const source: Source = i.premium ? 'premium' : i.source === 'taste' || i.source === 'duo' ? i.source : 'starter';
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
      acquiredAt: i.acquiredAt,
      progress: i.progress,
      product: p ? { sku: p.sku, priceCents: p.priceCents, currency: p.currency } : null,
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
const RARITY_ORDER: Record<Rarity, number> = { common: 0, rare: 1, epic: 2 };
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

export function itemsInTab(items: readonly WardrobeItem[], tab: WardrobeTab): WardrobeItem[] {
  return tab === 'pfp' ? [] : sortForTab(items.filter((i) => i.kind === tab));
}

/** Warna kulit preset (original, rentang terang → gelap). Default sama dengan DEFAULT_LOADOUT.skinTone. */
export const SKIN_TONES = ['#F3D2B6', '#E8BC97', '#D9A27A', '#C68863', '#A86B47', '#8A5233', '#6B3E26', '#4B2B1B'] as const;

/** Batas upload PFP di client (cermin `PFP_MAX_BYTES` di lib/profile/pfp.ts; server tetap ngecek). */
export const PFP_UPLOAD = { maxBytes: 5 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp'] } as const;

export function pfpFileProblem(file: { size: number; type: string }): 'too_large' | 'not_image' | null {
  if (!(PFP_UPLOAD.types as readonly string[]).includes(file.type)) return 'not_image';
  if (file.size > PFP_UPLOAD.maxBytes) return 'too_large';
  return null;
}

/** Jeda cek status setelah balik dari checkout (ms, B6). Webhook Polar biasanya < 10 detik. */
export const CHECKOUT_POLL_MS = [0, 2000, 3000, 5000, 8000, 12000] as const;
/** Entitlement dianggap "baru" kalau dikasih dalam 30 menit terakhir. */
const FRESH_MS = 30 * 60 * 1000;

/** Baris GET /api/billing/status. */
export type Entitlement = { sku: string; status: string; granted_at: string };

/** Ada entitlement aktif yang baru dikasih? Status bayar selalu dari server, bukan dari URL balik checkout. */
export function hasFreshEntitlement(list: readonly Entitlement[], now = Date.now()): boolean {
  return list.some((e) => e.status === 'active' && now - Date.parse(e.granted_at) < FRESH_MS);
}
