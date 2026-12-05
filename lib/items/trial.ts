/**
 * Trial kostum film (keputusan owner 4 Des): 14 hari per akun sejak daftar. Sumber kebenaran = database
 * (`costume_trial_ends`, `in_costume_trial`, docs/film-costumes.md); di sini cuma ngebentuk buat tampilan.
 */
export const COSTUME_TRIAL_DAYS = 14;

export interface CostumeTrial {
  /** ISO, kapan trial selesai. */
  endsAt: string;
  active: boolean;
  /** Sisa hari (dibulatkan ke atas), 0 kalau udah selesai. */
  daysLeft: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function costumeTrial(endsAt: string | null | undefined, now: Date = new Date()): CostumeTrial | null {
  if (!endsAt) return null;
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return null;
  const left = end.getTime() - now.getTime();
  return { endsAt: end.toISOString(), active: left > 0, daysLeft: left > 0 ? Math.ceil(left / DAY_MS) : 0 };
}
