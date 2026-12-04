import type { BlendListItem } from '@/lib/blend/list.server';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';

/**
 * Data contoh buat /styleguide/views (QA visual tanpa Supabase). Semua nama & angka karangan; nggak ada data orang asli.
 * Tanggal relatif ke `now` biar "berlaku sampai" selalu masuk akal.
 */
export const loadoutA: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'curly', outfit: 'hoodie', backdrop: 'neon-marquee' };
export const loadoutB: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'bob', outfit: 'cardigan', skinTone: '#8D5B3E', backdrop: 'drive-in' };
export const loadoutC: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'bun', outfit: 'turtleneck', skinTone: '#E8B894', backdrop: 'rooftop-screen' };

const day = 86_400_000;
export const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * day).toISOString();

export const meVerified = {
  username: 'popcornpilot',
  verified: true,
  films: 412,
  signatureColor: '#ED7524',
  region: 'ID',
  timeZone: 'Asia/Jakarta',
  locale: 'en',
  loadout: loadoutA,
  claim: null,
  privacy: { showInLobby: false, shelf: 'private', chat: 'nobody' },
  isAdult: false,
};

export const meNew = {
  ...meVerified,
  username: null,
  verified: false,
  films: 0,
  signatureColor: null,
  region: null,
  timeZone: null,
  locale: null,
  loadout: DEFAULT_LOADOUT,
};

export const blends: BlendListItem[] = [
  {
    id: '00000000-0000-4000-8000-000000000001', you: 'a', status: 'accepted', score: 92, relationship: 'partner',
    createdAt: iso(-3), acceptedAt: iso(-3), expiresAt: iso(4),
    partner: { username: 'reelrosa', signatureColor: '#198294', loadout: loadoutB },
  },
  {
    id: '00000000-0000-4000-8000-000000000002', you: 'b', status: 'accepted', score: 61, relationship: 'bestie',
    createdAt: iso(-9), acceptedAt: iso(-8), expiresAt: iso(-2),
    partner: { username: 'midnightmatinee', signatureColor: '#E2B33C', loadout: loadoutC },
  },
  {
    id: '00000000-0000-4000-8000-000000000003', you: 'a', status: 'accepted', score: 23, relationship: 'rival',
    createdAt: iso(-20), acceptedAt: iso(-19), expiresAt: iso(-13),
    partner: { username: null, signatureColor: null, loadout: DEFAULT_LOADOUT },
  },
  {
    id: '00000000-0000-4000-8000-000000000004', you: 'a', status: 'pending', score: null, relationship: 'family',
    createdAt: iso(-1), acceptedAt: null, expiresAt: iso(6), partner: null,
  },
];

export const TOKEN = 'Fx7kQ2mZpL9vR4tW8yB3nC6dH1jK5sA0eG2uI7oP9qX';
