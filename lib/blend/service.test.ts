import { describe, expect, it } from 'vitest';
import { EMPTY_SHELVES, fakeComputer, memoryRepo } from '@/tests/fixtures/blend-repo';
import {
  acceptInvite,
  BlendError,
  createInvite,
  declineInvite,
  deleteBlend,
  hashToken,
  inviteInfo,
  isMember,
  MAX_PENDING_INVITES,
  shelvesFor,
  updateShare,
} from './service';
import type { LoadedMember } from './types';
import { toBlendView } from './view';

const member = (id: string, films: number[]): LoadedMember => ({
  id,
  username: id,
  verified: true,
  region: 'ID',
  locale: 'id-ID',
  profile: { watches: films.map((tmdbId) => ({ tmdbId, rating: 4 })) },
});
const A = 'user-a';
const B = 'user-b';
const C = 'user-c';
const NOW = new Date('2026-12-03T10:00:00Z');
const setup = () => memoryRepo({ [A]: member(A, [1, 2, 3]), [B]: member(B, [2, 3, 4]), [C]: member(C, []) });
const code = async (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e as BlendError).code);

describe('undangan', () => {
  it('token acak 43 karakter, yang disimpan cuma hash-nya, berlaku 7 hari', async () => {
    const { repo, blends } = setup();
    const invite = await createInvite(repo, A, 'partner', NOW);
    expect(invite.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = blends.get(invite.id)!;
    expect(stored.tokenHash).toBe(hashToken(invite.token));
    expect(JSON.stringify(stored)).not.toContain(invite.token);
    expect(invite.expiresAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it(`maks ${MAX_PENDING_INVITES} undangan pending per orang`, async () => {
    const { repo } = setup();
    for (let i = 0; i < MAX_PENDING_INVITES; i++) await createInvite(repo, A, 'bestie', NOW);
    expect(await code(createInvite(repo, A, 'bestie', NOW))).toBe('too_many_invites');
  });

  it('info undangan cuma status + username pengundang, nggak ada data film', async () => {
    const { repo } = setup();
    const { token } = await createInvite(repo, A, 'bestie', NOW);
    const info = await inviteInfo(repo, token, NOW);
    expect(info).toEqual({ state: 'pending', expiresAt: '2026-12-10T10:00:00.000Z', inviter: { id: A, username: A, verified: true } });
    expect(JSON.stringify(info)).not.toMatch(/watches|rating|tmdb/);
    expect((await inviteInfo(repo, token, new Date('2026-12-10T10:00:01Z')))?.state).toBe('expired');
    expect(await inviteInfo(repo, 'x'.repeat(43), NOW)).toBeNull();
  });
});

describe('persetujuan dua arah', () => {
  it('blend baru dihitung setelah B setuju; sebelum itu B bukan anggota', async () => {
    const { repo, blends } = setup();
    const computer = fakeComputer();
    const { id, token } = await createInvite(repo, A, 'partner', NOW);
    expect(computer.scoreCalls).toBe(0);
    expect(isMember(blends.get(id)!, B)).toBe(false);

    const { blendId } = await acceptInvite(repo, computer, token, B, 'partner', NOW);
    expect(blendId).toBe(id);
    expect(computer.scoreCalls).toBe(1);
    expect(isMember(blends.get(id)!, B)).toBe(true);
    expect(blends.get(id)!.relationship).toBe('partner');
    expect(blends.get(id)!.result).not.toHaveProperty('tier'); // tier nggak pernah disimpan
  });

  it('pilihan hubungan beda -> bestie', async () => {
    const { repo, blends } = setup();
    const { id, token } = await createInvite(repo, A, 'partner', NOW);
    await acceptInvite(repo, fakeComputer(), token, B, 'rival', NOW);
    expect(blends.get(id)!.relationship).toBe('bestie');
  });

  it('ditolak: undangan sendiri, kedaluwarsa, udah dipakai, belum nyambungin Letterboxd', async () => {
    const { repo } = setup();
    const { token } = await createInvite(repo, A, 'bestie', NOW);
    expect(await code(acceptInvite(repo, fakeComputer(), token, A, 'bestie', NOW))).toBe('own_invite');
    expect(await code(acceptInvite(repo, fakeComputer(), token, B, 'bestie', new Date('2026-12-11T00:00:00Z')))).toBe('expired');
    expect(await code(acceptInvite(repo, fakeComputer(), token, C, 'bestie', NOW))).toBe('needs_letterboxd');
    await acceptInvite(repo, fakeComputer(), token, B, 'bestie', NOW);
    expect(await code(acceptInvite(repo, fakeComputer(), token, C, 'bestie', NOW))).toBe('already_used');
    expect(await code(declineInvite(repo, token, C, NOW))).toBe('already_used');
    expect(await code(acceptInvite(repo, fakeComputer(), 'y'.repeat(43), B, 'bestie', NOW))).toBe('not_found');
  });

  it('pengundang belum nyambungin Letterboxd -> ditolak dengan kode sendiri', async () => {
    const { repo } = setup();
    const { token } = await createInvite(repo, C, 'bestie', NOW);
    expect(await code(acceptInvite(repo, fakeComputer(), token, B, 'bestie', NOW))).toBe('inviter_needs_letterboxd');
  });

  it('tolak undangan: setelah itu nggak bisa diterima', async () => {
    const { repo } = setup();
    const { token } = await createInvite(repo, A, 'bestie', NOW);
    await declineInvite(repo, token, B, NOW);
    expect(await code(acceptInvite(repo, fakeComputer(), token, B, 'bestie', NOW))).toBe('already_used');
  });

  it('rak gagal dihitung (TMDB down) -> blend tetap jadi, rak dihitung ulang nanti', async () => {
    const { repo, shelves } = setup();
    const computer = { ...fakeComputer(), shelves: async () => Promise.reject(new Error('TMDB down')) };
    const { token } = await createInvite(repo, A, 'bestie', NOW);
    const { blendId } = await acceptInvite(repo, computer, token, B, 'bestie', NOW);
    expect(shelves.has(blendId)).toBe(false);
  });
});

describe('akses setelah jadi', () => {
  it('bukan anggota -> not_found (nggak bocorin keberadaan), anggota bisa hapus', async () => {
    const { repo, blends } = setup();
    const { token, id } = await createInvite(repo, A, 'bestie', NOW);
    await acceptInvite(repo, fakeComputer(), token, B, 'bestie', NOW);
    expect(await code(deleteBlend(repo, id, C))).toBe('not_found');
    expect(await code(updateShare(repo, id, C, { public: true, hideRatings: true, hideUsernames: false }))).toBe('not_found');
    await updateShare(repo, id, B, { public: true, hideRatings: true, hideUsernames: true });
    expect(blends.get(id)!.share).toEqual({ public: true, hideRatings: true, hideUsernames: true });
    await deleteBlend(repo, id, B);
    expect(blends.has(id)).toBe(false);
  });

  it('rak: cache 24 jam, lewat itu dihitung ulang', async () => {
    const { repo, blends } = setup();
    const computer = fakeComputer();
    const { token, id } = await createInvite(repo, A, 'bestie', NOW);
    await acceptInvite(repo, computer, token, B, 'bestie', NOW);
    expect(computer.shelfCalls).toBe(1);
    await shelvesFor(repo, computer, blends.get(id)!, new Date());
    expect(computer.shelfCalls).toBe(1);
    await shelvesFor(repo, computer, blends.get(id)!, new Date(Date.now() + 25 * 3_600_000));
    expect(computer.shelfCalls).toBe(2);
  });

  it('tampilan: tier dihitung dari skor, "kamu" = a atau b', async () => {
    const { repo, blends } = setup();
    const { token, id } = await createInvite(repo, A, 'partner', NOW);
    await acceptInvite(repo, fakeComputer(91), token, B, 'partner', NOW);
    const view = toBlendView(blends.get(id)!, EMPTY_SHELVES, B, { a: await repo.member(A), b: await repo.member(B) })!;
    expect(view.you).toBe('b');
    expect(view.result.tier).toBe('cinephile');
    expect(view.members).toEqual({ a: { username: A }, b: { username: B } });
  });
});
