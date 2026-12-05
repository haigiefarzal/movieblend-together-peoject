import { HttpError } from '@/lib/api/errors';
import type { RssParseResult } from '@/lib/import/rss';
import { letterboxdUsername } from '@/lib/import/rss';
import { createVerificationCode, hasVerificationList } from '@/lib/import/verify';

/**
 * Verifikasi pemilik username Letterboxd (wajib sebelum launch). Alur:
 * 1. claim(username) -> kode MB-XXXX (berlaku 2 jam).
 * 2. User bikin list (boleh kosong) di Letterboxd berjudul kode itu.
 * 3. verify() -> server baca RSS publik (fresh), list ketemu -> username jadi milik user (bukti terbaru menang).
 * Murni (dependensi dioper), implementasi Supabase di letterboxd.server.ts.
 */
export const CLAIM_TTL_MS = 2 * 60 * 60 * 1000;
export const MAX_VERIFY_ATTEMPTS = 10;

export interface Claim {
  username: string;
  code: string;
  attempts: number;
  expiresAt: string;
}

export type Feed = ({ ok: true } & RssParseResult) | { ok: false; error: 'invalid_username' | 'not_found' | 'unavailable' | 'too_large' };

export interface VerifyDeps {
  getClaim(userId: string): Promise<Claim | null>;
  saveClaim(userId: string, claim: Claim): Promise<void>;
  /** Atomik: +1 kalau klaim masih hidup dan belum `max`. Balik jumlah baru, atau null (habis / nggak ada). */
  bumpAttempts(userId: string, max: number): Promise<number | null>;
  /** Satu transaksi di database: set username + verified, lepas dari pemegang lama, hapus klaim. */
  confirm(userId: string, username: string): Promise<void>;
  fetchFeed(username: string, fresh: boolean): Promise<Feed>;
  random?: (n: number) => Uint8Array;
}

const FEED_STATUS = { invalid_username: 400, not_found: 404, unavailable: 502, too_large: 502 } as const;

export async function claimUsername(deps: VerifyDeps, userId: string, rawUsername: string, now = new Date()): Promise<Claim> {
  const parsed = letterboxdUsername.safeParse(rawUsername);
  if (!parsed.success) throw new HttpError('invalid_username', 400);
  // Profilnya harus ada & RSS-nya kebaca, biar user nggak bikin list buat username yang salah ketik.
  const feed = await deps.fetchFeed(parsed.data, false);
  if (!feed.ok) throw new HttpError(feed.error, FEED_STATUS[feed.error]);
  const claim: Claim = {
    username: parsed.data,
    code: createVerificationCode(deps.random),
    attempts: 0,
    expiresAt: new Date(now.getTime() + CLAIM_TTL_MS).toISOString(),
  };
  await deps.saveClaim(userId, claim);
  return claim;
}

export async function verifyClaim(
  deps: VerifyDeps,
  userId: string,
  now = new Date(),
): Promise<{ username: string; feed: RssParseResult }> {
  const claim = await deps.getClaim(userId);
  if (!claim) throw new HttpError('no_claim', 404);
  if (new Date(claim.expiresAt) <= now) throw new HttpError('claim_expired', 410);
  // 409 (bukan 429): bukan "tunggu sebentar", tapi harus minta kode baru lewat /claim.
  if (claim.attempts >= MAX_VERIFY_ATTEMPTS) throw new HttpError('too_many_attempts', 409);

  // Letterboxd lagi gangguan = percobaan nggak dihitung.
  const feed = await deps.fetchFeed(claim.username, true);
  if (!feed.ok) throw new HttpError(feed.error, FEED_STATUS[feed.error]);
  const attempts = await deps.bumpAttempts(userId, MAX_VERIFY_ATTEMPTS);
  if (attempts === null) throw new HttpError('too_many_attempts', 409);
  if (!hasVerificationList(feed.lists, claim.code)) {
    throw new HttpError('code_not_found', 409, { code: claim.code, attemptsLeft: MAX_VERIFY_ATTEMPTS - attempts });
  }
  await deps.confirm(userId, claim.username);
  return { username: claim.username, feed };
}
