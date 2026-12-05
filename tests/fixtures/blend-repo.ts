import type { BlendComputer, BlendRepo, LoadedMember, StoredBlend } from '@/lib/blend/types';
import { DEFAULT_SHARE, DEFAULT_SHARE_CHOICES, effectiveShare } from '@/lib/blend/types';
import type { BlendScore } from '@/lib/engine/blend';
import type { Shelves } from '@/lib/types';

/** Repo blend di memori buat test service (aturan undangan tanpa database). */
export function memoryRepo(members: Record<string, LoadedMember>) {
  const blends = new Map<string, StoredBlend & { tokenHash: string }>();
  const shelves = new Map<string, { shelves: Shelves; computedAt: string }>();
  let seq = 0;
  const repo: BlendRepo = {
    async countPendingInvites(inviterId, now) {
      return [...blends.values()].filter((b) => b.inviterId === inviterId && b.status === 'pending' && new Date(b.expiresAt) > now).length;
    },
    async insertInvite({ inviterId, tokenHash, expiresAt, relationship }) {
      const id = `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
      blends.set(id, { id, tokenHash, inviterId, inviteeId: null, expiresAt, inviterRelationship: relationship, inviteeRelationship: null, relationship: null, status: 'pending', result: null, share: { ...DEFAULT_SHARE }, shareChoices: structuredClone(DEFAULT_SHARE_CHOICES) });
      return id;
    },
    async findByTokenHash(hash) {
      return [...blends.values()].find((b) => b.tokenHash === hash) ?? null;
    },
    async findById(id) {
      return blends.get(id) ?? null;
    },
    async markAccepted(id, patch) {
      const b = blends.get(id);
      if (!b || b.status !== 'pending') return false;
      Object.assign(b, { status: 'accepted', inviteeId: patch.inviteeId, inviteeRelationship: patch.inviteeRelationship, relationship: patch.relationship, result: patch.result });
      return true;
    },
    async markDeclined(id) {
      const b = blends.get(id);
      if (!b || b.status !== 'pending') return false;
      b.status = 'declined';
      return true;
    },
    async deleteBlend(id) {
      blends.delete(id);
      shelves.delete(id);
    },
    async updateShare(id, side, choice) {
      const b = blends.get(id);
      if (!b || b.status !== 'accepted') return null;
      b.shareChoices = { ...b.shareChoices, [side]: choice };
      b.share = effectiveShare(b.shareChoices);
      return b.shareChoices;
    },
    async saveShelves(id, s) {
      shelves.set(id, { shelves: s, computedAt: new Date().toISOString() });
    },
    async getShelves(id) {
      return shelves.get(id) ?? null;
    },
    async member(userId) {
      return members[userId] ?? null;
    },
    async identity(userId) {
      const m = members[userId];
      return m ? { username: m.username, verified: m.verified, signatureColor: null } : null;
    },
  };
  return { repo, blends, shelves };
}

export const EMPTY_SHELVES: Shelves = { watchTogether: [], oneHasSeen: [], comingSoon: [], seenTogether: [] };

export function fakeComputer(score = 72): BlendComputer & { scoreCalls: number; shelfCalls: number } {
  const c = {
    scoreCalls: 0,
    shelfCalls: 0,
    async score(_a: LoadedMember, _b: LoadedMember, relationship: BlendScore['relationship']): Promise<BlendScore> {
      c.scoreCalls++;
      return {
        score,
        confidence: 'high',
        sub: { R: 0.6, O: 0.2, D: 0.8 },
        tier: 'movie-pals',
        relationship,
        reasons: { match: { key: 'reason.match.sharedGenre', params: { genre: 'drama' } }, differ: { key: 'reason.differ.fewShared', params: { count: 3 } }, fun: { key: 'reason.fun.sharedCount', params: { count: 3 } } },
        personas: { a: 'eclectic', b: 'eclectic', duo: 'eclectic' },
        coRatedCount: 12,
      };
    },
    async shelves(): Promise<Shelves> {
      c.shelfCalls++;
      return EMPTY_SHELVES;
    },
  };
  return c;
}
