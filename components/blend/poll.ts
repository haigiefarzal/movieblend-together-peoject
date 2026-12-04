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

/**
 * Penjaga urutan buat data yang bisa diubah dua jalur (polling vs simpan dari panel share). `stamp()` dicatat pas
 * permintaan polling MULAI; `bump()` tiap ada perubahan lokal (mulai simpan / hasil simpan). Jawaban polling cuma
 * dipakai kalau `fresh(stamp)`: nggak ada perubahan lokal sejak permintaan itu dikirim.
 */
export function versionGate() {
  let version = 0;
  return {
    stamp: () => version,
    bump: () => {
      version += 1;
    },
    fresh: (stamp: number) => stamp === version,
  };
}
