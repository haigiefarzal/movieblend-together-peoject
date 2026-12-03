import { createHmac } from 'node:crypto';

/**
 * IP klien. Di Vercel, `x-forwarded-for` ditulis ulang oleh edge (nggak bisa dipalsuin client);
 * entri pertama = IP asli. Lokal/tes: fallback `x-real-ip`, lalu 'unknown'.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || headers.get('x-real-ip')?.trim() || 'unknown';
  return ip.slice(0, 64);
}

/**
 * IP disimpan cuma sebagai HMAC (buat kunci rate limit), jadi tabelnya nggak nyimpen IP mentah.
 * Kuncinya diturunin dari secret server dengan label sendiri; ganti secret = jendela rate limit ke-reset (aman).
 */
export function hashSubject(value: string, secret: string, label = 'mb-subject-v1'): string {
  return createHmac('sha256', `${label}:${secret}`).update(value).digest('base64url').slice(0, 32);
}
