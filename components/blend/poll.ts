/**
 * Jeda polling rak yang belum jadi (B4): 8 → 15 → 30 detik, habis itu berhenti dan nunjukin tombol "Coba lagi".
 * Server ngitung rak setelah blend disetujui (biasanya beberapa detik), jadi tiga kali cukup; kalau TMDB lagi gangguan,
 * jangan nembak terus (tiap GET bisa memicu hitung ulang di server).
 */
export const POLL_DELAYS_MS = [8_000, 15_000, 30_000] as const;

/** Jeda sebelum percobaan ke-`attempt` (0 = polling pertama). null = berhenti. */
export function nextPollDelay(attempt: number): number | null {
  if (!Number.isInteger(attempt) || attempt < 0) return null;
  return POLL_DELAYS_MS[attempt] ?? null;
}
