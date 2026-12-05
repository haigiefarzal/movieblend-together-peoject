/**
 * Batas kirim per aksi (checklist keamanan: rate limit di daftar, undangan, chat, lapor, plus semua API).
 * `by`: 'user' = per akun (setelah login), 'ip' = per alamat IP (di-HMAC, IP mentah nggak disimpan),
 * 'key' = subjek dikasih pemanggil (mis. hash email di login).
 * Jendela tetap (fixed window) di Postgres: lib/security/rate-limit.server.ts.
 */
export const LIMITS = {
  // Per IP sengaja longgar: operator seluler (CGNAT) bikin ribuan orang berbagi satu IP. Pengaman utamanya per email + Turnstile.
  login: { by: 'ip', max: 60, windowSec: 10 * 60 },
  loginEmail: { by: 'key', max: 3, windowSec: 15 * 60 },
  inviteCreate: { by: 'user', max: 20, windowSec: 24 * 60 * 60 },
  // Token 256 bit nggak bisa ditebak; batas ini cuma rem biaya. Longgar karena CGNAT (link disebar di grup).
  inviteView: { by: 'ip', max: 300, windowSec: 10 * 60 },
  inviteRespond: { by: 'user', max: 20, windowSec: 60 * 60 },
  // 100 judul per request: 200/jam = 20.000 judul, cukup buat import 4.500 film yang gagal di tengah lalu diulang.
  importMatch: { by: 'user', max: 200, windowSec: 60 * 60 },
  importWatches: { by: 'user', max: 40, windowSec: 60 * 60 },
  importRss: { by: 'user', max: 10, windowSec: 60 * 60 },
  usernameClaim: { by: 'user', max: 5, windowSec: 60 * 60 },
  usernameVerify: { by: 'user', max: 20, windowSec: 60 * 60 },
  pfp: { by: 'user', max: 10, windowSec: 60 * 60 },
  publicProfile: { by: 'ip', max: 120, windowSec: 10 * 60 },
  shareImage: { by: 'ip', max: 120, windowSec: 10 * 60 },
  checkout: { by: 'user', max: 10, windowSec: 60 * 60 },
  /** Beli item pakai koin (kostum film). Saldo & harga dicek di database; ini rem klik beruntun. */
  coinBuy: { by: 'user', max: 30, windowSec: 60 * 60 },
  // Dipisah: ekspor berkali-kali nggak boleh ngeblok hak hapus akun.
  accountExport: { by: 'user', max: 3, windowSec: 24 * 60 * 60 },
  accountDelete: { by: 'user', max: 3, windowSec: 24 * 60 * 60 },
  /** Baca data sendiri (hasil blend, Ruang Ganti, status). */
  userRead: { by: 'user', max: 300, windowSec: 10 * 60 },
  /** Ubah data sendiri yang ringan (loadout, setting share, hapus blend). */
  userWrite: { by: 'user', max: 120, windowSec: 10 * 60 },
  health: { by: 'ip', max: 60, windowSec: 60 },
  /** Konfirmasi umur: cuma bisa sekali, ini rem buat nebak-nebak. */
  ageConfirm: { by: 'user', max: 5, windowSec: 24 * 60 * 60 },
  // Lobi (A7). Checklist: chat & lapor wajib rate limit + Turnstile (Turnstile di minta chat, lapor, Ajak Blend).
  /** Baca status Lobi, roster, kartu, daftar chat, pesan (B7 polling pelan). */
  lobbyRead: { by: 'user', max: 600, windowSec: 10 * 60 },
  lobbyJoin: { by: 'user', max: 30, windowSec: 10 * 60 },
  /** Heartbeat tiap ~45 detik. */
  lobbyHeartbeat: { by: 'user', max: 60, windowSec: 10 * 60 },
  lobbyEmote: { by: 'user', max: 20, windowSec: 60 },
  follow: { by: 'user', max: 60, windowSec: 60 * 60 },
  block: { by: 'user', max: 30, windowSec: 60 * 60 },
  chatRequest: { by: 'user', max: 20, windowSec: 24 * 60 * 60 },
  chatSend: { by: 'user', max: 30, windowSec: 60 },
  chatSendDaily: { by: 'user', max: 1000, windowSec: 24 * 60 * 60 },
  report: { by: 'user', max: 20, windowSec: 24 * 60 * 60 },
  /**
   * Film Saya: "Juga nonton" (detail film) + "Nonton film yang sama" (Beranda). Longgar buat orang yang browsing, tapi
   * ngerem yang nyapu katalog buat ngumpulin riwayat tonton orang (audit 5 Des). Kena batas = bagian sosial kosong.
   */
  filmSocial: { by: 'user', max: 120, windowSec: 10 * 60 },
} as const satisfies Record<string, { by: 'user' | 'ip' | 'key'; max: number; windowSec: number }>;

export type LimitName = keyof typeof LIMITS;
export type LimitRule = (typeof LIMITS)[LimitName];
