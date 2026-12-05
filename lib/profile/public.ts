import type { EngineWatch, FilmCatalog } from '@/lib/engine/types';
import type { FilmRef, PersonaKey, Socket } from '@/lib/types';

/**
 * Bentuk data profil publik (A5). CUMA data publik: username, loadout, top 4, persona, badge.
 * Riwayat tontonan, rating, dan tanggal nggak pernah keluar dari sini.
 */
export interface PublicLoadout {
  pfp: { kind: 'upload' | 'headshot'; url: string } | null;
  hair: string;
  outfit: string;
  pose: string;
  backdrop: string;
  decoration: string | null;
  skinTone: string;
  equipped: Partial<Record<Socket, string>>;
}

export interface PublicProfile {
  username: string;
  verified: boolean;
  /** Warna selera (dekoratif: outfit karakter + lingkaran PFP), udah publik juga di kartu share. Hex 6 digit atau null. */
  signatureColor: string | null;
  loadout: PublicLoadout;
  top4: FilmRef[];
  persona: PersonaKey;
  badges: string[];
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
export const safeSignature = (v: unknown): string | null => (typeof v === 'string' && HEX.test(v) ? v : null);
const SOCKETS: readonly Socket[] = ['head', 'face', 'back', 'handL', 'handR', 'feet', 'aura'];
export const DEFAULT_LOADOUT: PublicLoadout = {
  pfp: null,
  hair: 'default',
  outfit: 'default-outfit',
  pose: 'idle',
  backdrop: 'cinema-seats',
  decoration: null,
  skinTone: '#C68863',
  equipped: {},
};

/** Bersihin loadout dari database: cuma key yang dikenal, slug valid, PFP cuma dari bucket kita. */
export function sanitizeLoadout(raw: unknown, pfpPrefix: string): PublicLoadout {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const slug = (v: unknown, fallback: string) => (typeof v === 'string' && SLUG.test(v) ? v : fallback);
  const pfp = o.pfp as { kind?: unknown; url?: unknown } | undefined;
  const equippedRaw = o.equipped && typeof o.equipped === 'object' ? (o.equipped as Record<string, unknown>) : {};
  const equipped: Partial<Record<Socket, string>> = {};
  for (const s of SOCKETS) if (typeof equippedRaw[s] === 'string' && SLUG.test(equippedRaw[s] as string)) equipped[s] = equippedRaw[s] as string;
  return {
    pfp:
      pfp && (pfp.kind === 'upload' || pfp.kind === 'headshot') && typeof pfp.url === 'string' && pfp.url.startsWith(pfpPrefix)
        ? { kind: pfp.kind, url: pfp.url }
        : null,
    hair: slug(o.hair, DEFAULT_LOADOUT.hair),
    outfit: slug(o.outfit, DEFAULT_LOADOUT.outfit),
    pose: slug(o.pose, DEFAULT_LOADOUT.pose),
    backdrop: slug(o.backdrop, DEFAULT_LOADOUT.backdrop),
    decoration: typeof o.decoration === 'string' && SLUG.test(o.decoration) ? o.decoration : null,
    skinTone: typeof o.skinTone === 'string' && HEX.test(o.skinTone) ? o.skinTone : DEFAULT_LOADOUT.skinTone,
    equipped,
  };
}

/** Top 4: rating tertinggi, lalu yang di-like, lalu paling baru; wajib ada di katalog. */
export function topFour(watches: readonly EngineWatch[], catalog: FilmCatalog): FilmRef[] {
  return [...watches]
    .filter((w) => catalog.has(w.tmdbId))
    .sort((x, y) => (y.rating ?? 0) - (x.rating ?? 0) || Number(Boolean(y.liked)) - Number(Boolean(x.liked)) || (y.watchedOn ?? '').localeCompare(x.watchedOn ?? ''))
    .slice(0, 4)
    .map((w) => {
      const f = catalog.get(w.tmdbId)!;
      return { tmdbId: f.tmdbId, title: f.title, year: f.year ?? 0, letterboxdTitle: w.title, posterPath: f.posterPath ?? undefined };
    });
}
