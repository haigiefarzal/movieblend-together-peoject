/**
 * Header keamanan + CSP buat semua halaman (dipasang di next.config.ts).
 * Sengaja TANPA nonce: nonce bikin semua halaman jadi dinamis (nggak bisa statis/di-cache), padahal halaman B
 * kebanyakan bisa statis. Gantinya: 'unsafe-inline' buat script/style (dibutuhin Next buat hydration tanpa nonce),
 * tapi sumber eksternal dikunci ketat dan nggak ada 'unsafe-eval' di produksi. Keputusan dicatat di docs/security.md.
 */
export interface SecurityHeaderOptions {
  /** NEXT_PUBLIC_SUPABASE_URL: auth & realtime dari browser, foto profil publik. */
  supabaseUrl?: string;
  /** `next dev`: React butuh 'unsafe-eval' buat stack trace. */
  dev: boolean;
  /** Situsnya HTTPS (Vercel). Lokal `pnpm start` di http jangan dipaksa upgrade. */
  https: boolean;
}

const TURNSTILE = 'https://challenges.cloudflare.com';
const TMDB_IMAGES = 'https://image.tmdb.org';
const GOOGLE_ACCOUNTS = 'https://accounts.google.com';

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy({ supabaseUrl, dev, https }: SecurityHeaderOptions): string {
  const supabase = origin(supabaseUrl);
  const supabaseWs = supabase?.replace(/^http/, 'ws') ?? null;
  const list = (...items: (string | null | false)[]) => items.filter(Boolean).join(' ');

  const directives: Record<string, string> = {
    'default-src': "'self'",
    // 'wasm-unsafe-eval' = runtime Rive (WASM di-host sendiri). Turnstile = script + iframe Cloudflare.
    'script-src': list("'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", dev && "'unsafe-eval'", TURNSTILE),
    'style-src': "'self' 'unsafe-inline'",
    'img-src': list("'self'", 'data:', 'blob:', TMDB_IMAGES, supabase),
    'font-src': "'self'",
    'connect-src': list("'self'", supabase, supabaseWs, TURNSTILE, dev && 'ws:'),
    'frame-src': TURNSTILE,
    'worker-src': "'self' blob:",
    'media-src': "'self' blob:",
    'manifest-src': "'self'",
    'object-src': "'none'",
    'base-uri': "'self'",
    // Login Google tanpa JS = POST form -> redirect ke Supabase -> Google; Chrome ngecek form-action di tiap redirect.
    'form-action': list("'self'", supabase, GOOGLE_ACCOUNTS),
    'frame-ancestors': "'none'",
  };
  const parts = Object.entries(directives).map(([key, value]) => `${key} ${value}`);
  if (https && !dev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function securityHeaders(options: SecurityHeaderOptions): { key: string; value: string }[] {
  const headers = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(options) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()',
    },
  ];
  if (options.https && !options.dev) {
    headers.push({ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' });
  }
  return headers;
}

/**
 * Halaman undangan: token ada di URL. Jangan diindeks, dan jangan kirim URL lengkap ke mana pun (referrer).
 * API juga nggak perlu diindeks.
 */
export const privatePathHeaders = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
];
