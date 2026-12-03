import 'server-only';

/**
 * Kill switch dari env (ganti di Vercel -> redeploy ±1 menit), buat hari launch:
 * PAUSE_SIGNUPS=true -> login/daftar baru ditahan; PAUSE_INVITES=true -> bikin & terima undangan ditahan.
 * (Saklar fitur lain: BILLING_ENABLED di lib/billing/config.server.ts, DUO_SET_ENABLED di lib/items/duo.server.ts.)
 */
export type Pausable = 'signups' | 'invites';

export function isPaused(what: Pausable): boolean {
  return process.env[what === 'signups' ? 'PAUSE_SIGNUPS' : 'PAUSE_INVITES'] === 'true';
}

/** Produksi beneran (bukan preview/lokal/staging): dipakai buat aturan fail-closed. */
export function isProduction(): boolean {
  return process.env.VERCEL_ENV === 'production';
}
