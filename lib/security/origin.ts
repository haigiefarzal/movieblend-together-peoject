/**
 * CSRF lapis kedua (lapis pertama: cookie sesi SameSite=Lax). Request yang ngubah data dari browser
 * wajib datang dari origin situs sendiri. Klien non-browser (tanpa Origin & Sec-Fetch-Site) dibiarkan:
 * mereka nggak bawa cookie korban, jadi bukan CSRF.
 */
export function isSameOrigin(request: Request, allowed: readonly string[]): boolean {
  const origin = request.headers.get('origin');
  if (origin) return origin !== 'null' && allowed.includes(origin);
  const site = request.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}

/**
 * Versi buat form HTML biasa (POST navigasi, bukan fetch). Halaman yang pasang `Referrer-Policy: no-referrer`
 * (halaman undangan) bikin browser ngirim `Origin: null` buat form POST-nya, walau ke situs sendiri (spec Fetch:
 * mode bukan cors → Origin ikut kebijakan referrer). Di kasus itu yang dipercaya `Sec-Fetch-Site: same-origin`:
 * header itu nggak bisa dipalsuin script dan nggak kena kebijakan referrer. `null` dari situs lain / iframe sandbox /
 * data: URL tetap ditolak (Sec-Fetch-Site-nya `cross-site`), begitu juga `null` tanpa Sec-Fetch-Site (browser lama).
 */
export function isSameOriginForm(request: Request, allowed: readonly string[]): boolean {
  if (request.headers.get('origin') === 'null') return request.headers.get('sec-fetch-site') === 'same-origin';
  return isSameOrigin(request, allowed);
}

/** Origin yang sah: URL situs resmi + origin request itu sendiri (preview Vercel punya domain sendiri). */
export function allowedOrigins(request: Request, siteUrl: string): string[] {
  const out = new Set<string>();
  try {
    out.add(new URL(siteUrl).origin);
  } catch {
    /* siteUrl rusak: cuma origin request */
  }
  out.add(new URL(request.url).origin);
  return [...out];
}
