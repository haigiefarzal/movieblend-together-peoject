/**
 * Pintu `/styleguide` (lab + fixture view). Fixture view pakai komponen ASLI (form Pengaturan, hapus akun, bikin undangan,
 * klaim Letterboxd), jadi kalau kebuka di produksi, tombolnya jalan pakai sesi orang yang lagi login. Makanya mati di
 * produksi (review keamanan B-1, 4 Des).
 *
 * - `STYLEGUIDE=1` → nyala di mana pun (mis. `next start` lokal buat QA), `STYLEGUIDE=0` → mati di mana pun.
 * - Vercel production → mati. Vercel preview + `pnpm dev` → nyala. Build produksi lain (self-host, `next start`) → mati.
 */
export function styleguideEnabled(env: Record<string, string | undefined> = currentEnv()): boolean {
  if (env.STYLEGUIDE === '1') return true;
  if (env.STYLEGUIDE === '0') return false;
  if (env.VERCEL_ENV === 'production') return false;
  return env.NODE_ENV !== 'production' || env.VERCEL_ENV === 'preview';
}

/**
 * Dibaca satu-satu sebagai `process.env.X` (bukan objek `process.env` utuh) biar Next bisa nge-inline nilainya pas
 * build: halaman lab dirender statis, jadi `STYLEGUIDE` harus ada pas `next build`. Fixture view dinamis, kebaca per request.
 */
function currentEnv(): Record<string, string | undefined> {
  return { STYLEGUIDE: process.env.STYLEGUIDE, VERCEL_ENV: process.env.VERCEL_ENV, NODE_ENV: process.env.NODE_ENV };
}
