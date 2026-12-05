import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoredBlend } from '@/lib/blend/types';

/**
 * Halaman publik /b/[id] (B4): loader cuma boleh ngasih data kalau DUA anggota setuju publik, nyembunyiin nama kalau
 * salah satu minta, dan nggak bocorin apa pun (null = 404) buat blend yang privat / belum diterima / nggak ada.
 */

const store = new Map<string, StoredBlend>();
const identity = vi.fn(async (userId: string) => ({ username: userId === 'u-a' ? 'rosa' : 'pilot', verified: true, signatureColor: null }));

vi.mock('@/lib/blend/repo.server', () => ({
  supabaseBlendRepo: () => ({ findById: async (id: string) => store.get(id) ?? null, identity }),
}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));
vi.mock('@/lib/profile/public.server', () => ({ pfpPrefix: () => '' }));
vi.mock('@/lib/blend/http.server', () => ({ rlsCanSeeBlend: async () => false }));

const { loadPublicBlend } = await import('@/app/[locale]/_lib/blend.server');

const ID = '6f1c2b9e-4d3a-4c8e-9b1f-2a7d5e0c3b41';
const choice = (pub: boolean, hide = false) => ({ public: pub, hideRatings: true, hideUsernames: hide });

function blend(over: Partial<StoredBlend> = {}): StoredBlend {
  const a = over.shareChoices?.a ?? choice(true);
  const b = over.shareChoices?.b ?? choice(true);
  return {
    id: ID,
    inviterId: 'u-a',
    inviteeId: 'u-b',
    expiresAt: '2026-12-20T00:00:00Z',
    inviterRelationship: 'bestie',
    inviteeRelationship: 'bestie',
    relationship: 'bestie',
    status: 'accepted',
    result: {
      score: 81.6,
      confidence: 'high',
      sub: { R: 0.7, O: 0.3, D: 0.8 },
      relationship: 'bestie',
      reasons: {
        match: { key: 'reason.match.sharedGenre', params: { genre: 'drama' } },
        differ: { key: 'reason.differ.fewShared', params: { count: 3 } },
        fun: { key: 'reason.fun.sharedCount', params: { count: 3 } },
      },
      personas: { a: 'eclectic', b: 'eclectic', duo: 'eclectic' },
    },
    shareChoices: { a, b },
    share: { public: a.public && b.public, hideRatings: true, hideUsernames: a.hideUsernames || b.hideUsernames },
    ...over,
  };
}

beforeEach(() => {
  store.clear();
  identity.mockClear();
});

describe('loadPublicBlend', () => {
  it('publik (dua-duanya setuju): skor dibulatkan + username, tanpa data lain', async () => {
    store.set(ID, blend());
    const data = await loadPublicBlend(ID, null);
    expect(data).toEqual({ id: ID, score: 82, relationship: 'bestie', names: { a: 'rosa', b: 'pilot' }, viewerIsMember: false });
  });

  it('cuma satu yang setuju = 404 buat orang luar', async () => {
    store.set(ID, blend({ shareChoices: { a: choice(true), b: choice(false) } }));
    expect(await loadPublicBlend(ID, null)).toBeNull();
    expect(await loadPublicBlend(ID, 'u-stranger')).toBeNull();
  });

  it('anggota tetap dapet data walau privat (halaman ngalihin ke /blend/[id])', async () => {
    store.set(ID, blend({ shareChoices: { a: choice(false), b: choice(false) } }));
    expect((await loadPublicBlend(ID, 'u-b'))?.viewerIsMember).toBe(true);
  });

  it('salah satu minta nama disembunyikan → names null, identitas nggak dibaca', async () => {
    store.set(ID, blend({ shareChoices: { a: choice(true), b: choice(true, true) } }));
    const data = await loadPublicBlend(ID, null);
    expect(data?.names).toBeNull();
    expect(identity).not.toHaveBeenCalled();
  });

  it('id aneh, nggak ada, atau belum diterima = null', async () => {
    expect(await loadPublicBlend('not-a-uuid', null)).toBeNull();
    expect(await loadPublicBlend(ID, null)).toBeNull();
    store.set(ID, blend({ status: 'pending', inviteeId: null, result: null }));
    expect(await loadPublicBlend(ID, 'u-a')).toBeNull();
  });
});
