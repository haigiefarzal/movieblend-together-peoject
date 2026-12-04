/**
 * Status link publik dari sudut pandang yang baca (B4). Publik cuma berlaku kalau DUA anggota setuju (docs/share.md).
 * - `public`: dua-duanya setuju → siapa pun yang punya link bisa lihat kartunya.
 * - `waiting`: kamu udah setuju, partner belum.
 * - `asked`: partner udah setuju, kamu belum.
 * - `private`: belum ada yang setuju.
 */
export type ShareStatus = 'public' | 'waiting' | 'asked' | 'private';

export function shareStatus(share: { public: boolean; yours: { public: boolean }; partnerPublic: boolean }): ShareStatus {
  if (share.public) return 'public';
  if (share.yours.public) return 'waiting';
  if (share.partnerPublic) return 'asked';
  return 'private';
}
