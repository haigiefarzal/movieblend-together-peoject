/**
 * Beli / top-up cuma 18+ (docs/polar.md › Sebelum nyala di produksi): kebijakan Polar ngelarang layanan buat anak,
 * dan pengguna di bawah 18 di MovieBlend nggak boleh bayar. `is_adult` cuma ditulis server (tahun lahir + cron harian).
 *
 * - Tahun lahir belum dikonfirmasi -> `age_required` (UI nanya tahun lahir dulu, lihat GET /api/me `ageConfirmed`).
 * - Udah dikonfirmasi tapi belum 18 (termasuk di bawah 13) -> `adults_only`.
 */
export type BuyerAge = { is_adult: boolean | null; age_confirmed_at: string | null } | null;

export function purchaseAgeError(profile: BuyerAge): 'age_required' | 'adults_only' | null {
  if (!profile?.age_confirmed_at) return 'age_required';
  return profile.is_adult === true ? null : 'adults_only';
}
