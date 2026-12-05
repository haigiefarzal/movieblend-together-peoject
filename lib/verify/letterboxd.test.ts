import { describe, expect, it } from 'vitest';
import { HttpError } from '@/lib/api/errors';
import { claimUsername, MAX_VERIFY_ATTEMPTS, verifyClaim, type Claim, type Feed, type VerifyDeps } from './letterboxd';

const NOW = new Date('2026-12-12T10:00:00Z');
const U = 'user-1';

function deps(lists: string[] = [], feedOk: boolean | (() => boolean) = true) {
  const claims = new Map<string, Claim>();
  const confirmed: [string, string][] = [];
  const fresh: boolean[] = [];
  const d: VerifyDeps = {
    getClaim: async (id) => claims.get(id) ?? null,
    saveClaim: async (id, c) => void claims.set(id, c),
    bumpAttempts: async (id, max) => {
      const c = claims.get(id);
      if (!c || c.attempts >= max) return null;
      c.attempts += 1;
      return c.attempts;
    },
    confirm: async (id, username) => void confirmed.push([id, username]),
    fetchFeed: async (_u, isFresh): Promise<Feed> => {
      fresh.push(isFresh);
      return (typeof feedOk === 'function' ? feedOk() : feedOk) ? { ok: true, watches: [], skipped: 0, lists: lists.map((title) => ({ title })) } : { ok: false, error: 'not_found' };
    },
    random: () => new Uint8Array([0, 1, 2, 3]),
  };
  return { d, claims, confirmed, fresh };
}

const code = async (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e instanceof HttpError ? e.code : 'other'));

describe('verifikasi username Letterboxd', () => {
  it('klaim: username dicek dulu (format + RSS ada), kode MB-XXXX berlaku 2 jam', async () => {
    const { d, claims } = deps();
    expect(await code(claimUsername(d, U, 'bad name!', NOW))).toBe('invalid_username');
    const claim = await claimUsername(d, U, ' haigie ', NOW);
    expect(claim).toEqual({ username: 'haigie', code: 'MB-2345', attempts: 0, expiresAt: '2026-12-12T12:00:00.000Z' });
    expect(claims.get(U)).toEqual(claim);
    expect(await code(claimUsername(deps([], false).d, U, 'ghost', NOW))).toBe('not_found');
  });

  it('kode belum ada di RSS -> 409 + sisa percobaan; RSS selalu dibaca fresh', async () => {
    const { d, confirmed, fresh } = deps(['My favourites']);
    await claimUsername(d, U, 'haigie', NOW);
    expect(await code(verifyClaim(d, U, NOW))).toBe('code_not_found');
    expect(confirmed).toEqual([]);
    expect(fresh).toEqual([false, true]);
  });

  it('kode ketemu (spasi/huruf kecil diabaikan) -> username dikonfirmasi', async () => {
    const { d, confirmed } = deps(['  mb-2345 ']);
    await claimUsername(d, U, 'haigie', NOW);
    expect((await verifyClaim(d, U, NOW)).username).toBe('haigie');
    expect(confirmed).toEqual([[U, 'haigie']]);
  });

  it('nggak ada klaim / kedaluwarsa / kebanyakan nyoba -> ditolak', async () => {
    const { d, claims } = deps(['MB-2345']);
    expect(await code(verifyClaim(d, U, NOW))).toBe('no_claim');
    await claimUsername(d, U, 'haigie', NOW);
    expect(await code(verifyClaim(d, U, new Date('2026-12-12T12:00:01Z')))).toBe('claim_expired');
    claims.get(U)!.attempts = MAX_VERIFY_ATTEMPTS;
    expect(await code(verifyClaim(d, U, NOW))).toBe('too_many_attempts');
  });

  it('Letterboxd lagi gangguan nggak makan jatah percobaan; habis -> 409 (minta kode baru)', async () => {
    let up = false;
    const { d, claims } = deps(['nope'], () => up);
    await claimUsername(d, U, 'haigie', NOW).catch(() => undefined);
    claims.set(U, { username: 'haigie', code: 'MB-2345', attempts: 0, expiresAt: '2026-12-12T12:00:00Z' });
    for (let i = 0; i < 3; i++) expect(await code(verifyClaim(d, U, NOW))).toBe('not_found');
    expect(claims.get(U)!.attempts).toBe(0);
    up = true;
    for (let i = 0; i < MAX_VERIFY_ATTEMPTS; i++) expect(await code(verifyClaim(d, U, NOW))).toBe('code_not_found');
    const last = await verifyClaim(d, U, NOW).catch((e: HttpError) => e);
    expect(last).toMatchObject({ code: 'too_many_attempts', status: 409 });
  });

  it('list orang lain yang kebetulan mirip kode nggak bisa dipakai (format wajib MB-XXXX persis)', async () => {
    const { d } = deps(['MB-2345 extra', 'xMB-2345']);
    await claimUsername(d, U, 'haigie', NOW);
    expect(await code(verifyClaim(d, U, NOW))).toBe('code_not_found');
  });
});
