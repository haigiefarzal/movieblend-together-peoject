import { tierFor } from '@/lib/engine/tier';
import type { BlendResult, Shelves } from '@/lib/types';
import { shareView } from './service';
import type { MemberProfile, StoredBlend } from './types';

export interface BlendView {
  id: string;
  /** Kamu siapa di blend ini: a = pengundang, b = yang diundang. */
  you: 'a' | 'b';
  members: { a: { username: string | null }; b: { username: string | null } };
  result: BlendResult;
  /** Yang berlaku + pilihan kamu + partner udah setuju publik belum. Publik cuma kalau dua-duanya setuju. */
  share: ReturnType<typeof shareView>;
  /** true = rak belum kehitung (baru setuju / TMDB lagi gangguan). Rak kosong; minta lagi beberapa detik kemudian. */
  shelvesPending: boolean;
}

/** Gabungin hasil tersimpan + rak jadi BlendResult. Tier dihitung dari score (nggak pernah disimpan). */
export function toBlendView(
  blend: StoredBlend,
  shelves: Shelves,
  userId: string,
  members: { a: MemberProfile | null; b: MemberProfile | null },
  shelvesPending = false,
): BlendView | null {
  if (!blend.result) return null;
  const you = blend.inviterId === userId ? 'a' : 'b';
  const names = { a: members.a?.username ?? null, b: members.b?.username ?? null };
  return {
    id: blend.id,
    you,
    members: { a: { username: names.a }, b: { username: names.b } },
    result: { ...blend.result, tier: tierFor(blend.result.score), shelves: withMemberNames(shelves, names) },
    share: shareView(blend.shareChoices, you),
    shelvesPending,
  };
}

/**
 * Nama di alasan `oneLoved` diisi saat dibaca, dari username terbaru (rak di-cache 24 jam; orang bisa verifikasi
 * belakangan). Username kosong -> param kosong: UI isi sendiri (mis. "kamu" / "partnermu") pakai `recommendedTo`.
 */
export function withMemberNames(shelves: Shelves, names: { a: string | null; b: string | null }): Shelves {
  return {
    ...shelves,
    oneHasSeen: shelves.oneHasSeen.map((rec) => {
      if (rec.why.key !== 'oneLoved' || !rec.recommendedTo) return rec;
      const to = rec.recommendedTo;
      const from = to === 'a' ? 'b' : 'a';
      return { ...rec, why: { ...rec.why, params: { ...rec.why.params, name: names[from] ?? '', other: names[to] ?? '' } } };
    }),
  };
}
