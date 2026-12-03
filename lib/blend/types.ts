import type { BlendScore } from '@/lib/engine/blend';
import type { EngineProfile } from '@/lib/engine/types';
import type { Relationship, Shelves } from '@/lib/types';

export interface ShareSettings {
  public: boolean; // boleh dilihat tanpa login (kartu share, preview link)
  hideRatings: boolean; // kartu publik nggak pernah bawa rating detail; ini buat kartu yang diunduh anggota
  hideUsernames: boolean;
}

export const DEFAULT_SHARE: ShareSettings = { public: false, hideRatings: true, hideUsernames: false };

/** Pilihan tiap anggota (a = pengundang, b = yang diundang). Disimpan di blends.share. */
export interface ShareChoices {
  a: ShareSettings;
  b: ShareSettings;
}

export const DEFAULT_SHARE_CHOICES: ShareChoices = { a: { ...DEFAULT_SHARE }, b: { ...DEFAULT_SHARE } };

/**
 * Yang berlaku = gabungan paling privat: publik cuma kalau DUA-DUANYA setuju (checklist PLAN: "versi publik yang mereka
 * setujui"), username/rating disembunyiin kalau salah satu minta.
 */
export function effectiveShare(choices: ShareChoices): ShareSettings {
  return {
    public: choices.a.public && choices.b.public,
    hideRatings: choices.a.hideRatings || choices.b.hideRatings,
    hideUsernames: choices.a.hideUsernames || choices.b.hideUsernames,
  };
}

/** Hasil yang disimpan. Tier sengaja nggak ikut: dihitung ulang dari score + relationship saat dibaca. */
export type StoredResult = Omit<BlendScore, 'coRatedCount' | 'tier'>;

export interface StoredBlend {
  id: string;
  inviterId: string;
  inviteeId: string | null;
  expiresAt: string;
  inviterRelationship: Relationship;
  inviteeRelationship: Relationship | null;
  relationship: Relationship | null;
  status: 'pending' | 'accepted' | 'declined';
  result: StoredResult | null;
  /** Yang berlaku (effectiveShare). */
  share: ShareSettings;
  shareChoices: ShareChoices;
}

export interface MemberProfile {
  id: string;
  /** Username Letterboxd yang udah dibuktiin (kode MB-XXXX). null = belum verifikasi. */
  username: string | null;
  verified: boolean;
  region: string | null;
  locale: string | null;
}

export interface LoadedMember extends MemberProfile {
  profile: EngineProfile;
}

/** Akses data yang dibutuhin alur undangan (implementasi Supabase: repo.server.ts; test: memori). */
export interface BlendRepo {
  countPendingInvites(inviterId: string, now: Date): Promise<number>;
  insertInvite(row: { inviterId: string; tokenHash: string; expiresAt: string; relationship: Relationship }): Promise<string>;
  findByTokenHash(tokenHash: string): Promise<StoredBlend | null>;
  findById(id: string): Promise<StoredBlend | null>;
  /** Cuma berhasil kalau statusnya masih pending (cegah dua orang nerima undangan yang sama). */
  markAccepted(
    id: string,
    patch: { inviteeId: string; inviteeRelationship: Relationship; relationship: Relationship; result: StoredResult },
  ): Promise<boolean>;
  markDeclined(id: string): Promise<boolean>;
  deleteBlend(id: string): Promise<void>;
  /** Atomik per sisi (dua anggota bisa ngubah barengan). null = blend belum/bukan accepted. */
  updateShare(id: string, side: 'a' | 'b', choice: ShareSettings): Promise<ShareChoices | null>;
  saveShelves(id: string, shelves: Shelves): Promise<void>;
  getShelves(id: string): Promise<{ shelves: Shelves; computedAt: string } | null>;
  member(userId: string): Promise<LoadedMember | null>;
  /** Cuma username, status verifikasi & warna selera (undangan anonim, kartu share: jangan muat riwayat tontonan). */
  identity(userId: string): Promise<{ username: string | null; verified: boolean; signatureColor: string | null } | null>;
}

export interface BlendComputer {
  score(a: LoadedMember, b: LoadedMember, relationship: Relationship): Promise<BlendScore>;
  shelves(a: LoadedMember, b: LoadedMember, result: Pick<BlendScore, 'confidence'>): Promise<Shelves>;
}
