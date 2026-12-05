import { createHash, randomBytes } from 'node:crypto';
import { HttpError } from '@/lib/api/errors';
import { agreeRelationship } from '@/lib/engine/blend';
import type { Relationship, Shelves } from '@/lib/types';
import type { BlendScore } from '@/lib/engine/blend';
import { effectiveShare, type BlendComputer, type BlendRepo, type ShareChoices, type ShareSettings, type StoredBlend, type StoredResult } from './types';

/**
 * Alur undangan & persetujuan dua arah (A4). Aturan:
 * - Undangan berlaku 7 hari, token acak 32 byte; yang disimpan cuma hash SHA-256.
 * - Sebelum B setuju, B cuma lihat nama pengundang, nggak ada data film A (dan sebaliknya).
 * - Blend dihitung HANYA setelah B setuju; kalau pilihan hubungan beda -> bestie.
 * - Salah satu anggota bisa hapus blend kapan aja; semua turunannya ikut kehapus (cascade).
 */

export const INVITE_TTL_DAYS = 7;
export const MAX_PENDING_INVITES = 20;
export const SHELVES_TTL_MS = 24 * 60 * 60 * 1000;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export type InviteState = 'pending' | 'expired' | 'accepted' | 'declined';

export type BlendErrorCode =
  | 'not_found'
  | 'expired'
  | 'already_used'
  | 'own_invite'
  | 'needs_letterboxd'
  | 'inviter_needs_letterboxd'
  | 'too_many_invites'
  | 'not_member';

/** Error terencana alur blend; `route()` ngubah jadi JSON { error: code } + status. */
export class BlendError extends HttpError {
  declare readonly code: BlendErrorCode;
  constructor(code: BlendErrorCode, status: number) {
    super(code, status);
    this.name = 'BlendError';
  }
}

function stateOf(blend: StoredBlend, now: Date): InviteState {
  if (blend.status !== 'pending') return blend.status;
  return new Date(blend.expiresAt) <= now ? 'expired' : 'pending';
}

export async function createInvite(repo: BlendRepo, inviterId: string, relationship: Relationship, now = new Date()) {
  if ((await repo.countPendingInvites(inviterId, now)) >= MAX_PENDING_INVITES) throw new BlendError('too_many_invites', 429);
  const token = newToken();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_DAYS * 86_400_000).toISOString();
  const id = await repo.insertInvite({ inviterId, tokenHash: hashToken(token), expiresAt, relationship });
  return { id, token, expiresAt };
}

/** Info undangan buat halaman undangan (boleh tanpa login). Nggak ada data film siapa pun di sini. */
export async function inviteInfo(repo: BlendRepo, token: string, now = new Date()) {
  const blend = await repo.findByTokenHash(hashToken(token));
  if (!blend) return null;
  const inviter = await repo.identity(blend.inviterId);
  return {
    state: stateOf(blend, now),
    expiresAt: blend.expiresAt,
    inviter: { id: blend.inviterId, username: inviter?.username ?? null, verified: inviter?.verified ?? false },
  };
}

export interface AcceptOptions {
  now?: Date;
  /**
   * Jadwal hitung 4 rak. Default: ditunggu langsung. Route ngoper `after()` biar skor langsung balik
   * (reveal) dan rak dihitung setelah respons terkirim.
   */
  schedule?: (task: () => Promise<void>) => void;
  /** Rak gagal dihitung setelah setuju (dicatat ke ops_events; dicoba lagi pas dibuka). */
  onShelvesError?: (error: unknown) => void;
}

export async function acceptInvite(
  repo: BlendRepo,
  computer: BlendComputer,
  token: string,
  userId: string,
  relationship: Relationship,
  options: AcceptOptions | Date = {},
): Promise<{ blendId: string; score: number; relationship: Relationship }> {
  const { now = new Date(), schedule, onShelvesError } = options instanceof Date ? { now: options } : options;
  const blend = await repo.findByTokenHash(hashToken(token));
  if (!blend) throw new BlendError('not_found', 404);
  const state = stateOf(blend, now);
  if (state === 'expired') throw new BlendError('expired', 410);
  if (state !== 'pending') throw new BlendError('already_used', 409);
  if (blend.inviterId === userId) throw new BlendError('own_invite', 400);

  const [a, b] = await Promise.all([repo.member(blend.inviterId), repo.member(userId)]);
  if (!b?.profile.watches.length) throw new BlendError('needs_letterboxd', 409);
  if (!a?.profile.watches.length) throw new BlendError('inviter_needs_letterboxd', 409);

  // Baru sekarang (setelah setuju) data dua orang dipakai bareng.
  const agreed = agreeRelationship(blend.inviterRelationship, relationship);
  const result = withoutCount(await computer.score(a, b, agreed));
  const ok = await repo.markAccepted(blend.id, { inviteeId: userId, inviteeRelationship: relationship, relationship: agreed, result });
  if (!ok) throw new BlendError('already_used', 409);

  // Rak boleh gagal (TMDB lagi down): dicatat, lalu dihitung ulang waktu dibuka (shelvesFor).
  const computeShelves = async () => {
    try {
      await repo.saveShelves(blend.id, await computer.shelves(a, b, result));
    } catch (error) {
      onShelvesError?.(error);
    }
  };
  if (schedule) schedule(computeShelves);
  else await computeShelves();
  return { blendId: blend.id, score: result.score, relationship: agreed };
}

export async function declineInvite(repo: BlendRepo, token: string, userId: string, now = new Date()) {
  const blend = await repo.findByTokenHash(hashToken(token));
  if (!blend) throw new BlendError('not_found', 404);
  if (blend.inviterId === userId) throw new BlendError('own_invite', 400);
  if (stateOf(blend, now) !== 'pending') throw new BlendError('already_used', 409);
  await repo.markDeclined(blend.id);
}

/** Yang disimpan: tanpa jumlah internal dan tanpa tier (tier dihitung ulang saat dibaca). */
function withoutCount(score: BlendScore): StoredResult {
  const { score: value, confidence, sub, relationship, reasons, personas } = score;
  return { score: value, confidence, sub, relationship, reasons, personas };
}

export function isMember(blend: StoredBlend, userId: string): boolean {
  return blend.inviterId === userId || (blend.status === 'accepted' && blend.inviteeId === userId);
}

async function memberBlend(repo: BlendRepo, blendId: string, userId: string): Promise<StoredBlend> {
  const blend = await repo.findById(blendId);
  // Bukan anggota = 404 (jangan bocorin bahwa blend-nya ada).
  if (!blend || !isMember(blend, userId)) throw new BlendError('not_found', 404);
  return blend;
}

export async function deleteBlend(repo: BlendRepo, blendId: string, userId: string) {
  await memberBlend(repo, blendId, userId);
  await repo.deleteBlend(blendId);
}

/**
 * Pilihan share anggota yang login. Versi publik baru nyala kalau dua-duanya milih publik;
 * yang paling privat menang buat sembunyiin username/rating (effectiveShare).
 */
export async function updateShare(repo: BlendRepo, blendId: string, userId: string, choice: ShareSettings) {
  const blend = await memberBlend(repo, blendId, userId);
  if (blend.status !== 'accepted') throw new BlendError('not_found', 404);
  const side = blend.inviterId === userId ? 'a' : 'b';
  const choices = await repo.updateShare(blendId, side, choice);
  if (!choices) throw new BlendError('not_found', 404);
  return shareView(choices, side);
}

/** Buat UI: yang berlaku + pilihan sendiri + apakah partner udah setuju publik. */
export function shareView(choices: ShareChoices, side: 'a' | 'b') {
  return { ...effectiveShare(choices), yours: choices[side], partnerPublic: choices[side === 'a' ? 'b' : 'a'].public };
}

const EMPTY_SHELVES: Shelves = { watchTogether: [], oneHasSeen: [], comingSoon: [], seenTogether: [] };

/**
 * Rak buat dibaca (halaman hasil, kartu share). Nggak pernah bikin hasil blend gagal: kalau hitung ulang gagal
 * (TMDB mati), pakai cache lama kalau ada, kalau nggak rak kosong + `pending` (UI coba lagi sebentar lagi).
 * 4 rak tetap selalu ada (docs/recs.md).
 */
export async function shelvesOrPending(
  repo: BlendRepo,
  computer: BlendComputer,
  blend: StoredBlend,
  onError: (error: unknown) => void,
): Promise<{ shelves: Shelves; pending: boolean }> {
  try {
    return { shelves: await shelvesFor(repo, computer, blend), pending: false };
  } catch (error) {
    onError(error);
    const stale = await repo.getShelves(blend.id).catch(() => null);
    return stale ? { shelves: stale.shelves, pending: false } : { shelves: EMPTY_SHELVES, pending: true };
  }
}

/** Rak dari cache (24 jam); kadaluarsa/nggak ada -> hitung ulang. */
export async function shelvesFor(repo: BlendRepo, computer: BlendComputer, blend: StoredBlend, now = new Date()): Promise<Shelves> {
  const cached = await repo.getShelves(blend.id);
  if (cached && now.getTime() - new Date(cached.computedAt).getTime() < SHELVES_TTL_MS) return cached.shelves;
  if (!blend.inviteeId || !blend.result) return cached?.shelves ?? { watchTogether: [], oneHasSeen: [], comingSoon: [], seenTogether: [] };
  const [a, b] = await Promise.all([repo.member(blend.inviterId), repo.member(blend.inviteeId)]);
  if (!a || !b) throw new BlendError('not_found', 404);
  const shelves = await computer.shelves(a, b, blend.result);
  await repo.saveShelves(blend.id, shelves);
  return shelves;
}

export { memberBlend };
