import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Verifikasi tanda tangan webhook format Standard Webhooks (dipakai Polar):
 *   header webhook-id, webhook-timestamp (detik), webhook-signature ("v1,<base64> v1,<base64> ...")
 *   isi yang ditandatangani: `${id}.${timestamp}.${body mentah}`, HMAC-SHA256.
 * Kunci: secret "whsec_<base64>" -> byte hasil decode; selain itu byte UTF-8 secret apa adanya (cara SDK Polar).
 * Timestamp wajib dalam 5 menit (cegah replay).
 */
export const TOLERANCE_SECONDS = 5 * 60;

export type SignatureResult = { ok: true; id: string } | { ok: false; reason: 'missing_headers' | 'stale' | 'bad_signature' };

function key(secret: string): Buffer {
  return secret.startsWith('whsec_') ? Buffer.from(secret.slice(6), 'base64') : Buffer.from(secret, 'utf8');
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  return createHmac('sha256', key(secret)).update(`${id}.${timestamp}.${body}`).digest('base64');
}

export function verifyWebhook(
  secret: string,
  headers: { get(name: string): string | null },
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): SignatureResult {
  const id = headers.get('webhook-id');
  const ts = headers.get('webhook-timestamp');
  const sigHeader = headers.get('webhook-signature');
  if (!id || !ts || !sigHeader || !/^\d{1,12}$/.test(ts)) return { ok: false, reason: 'missing_headers' };
  const timestamp = Number(ts);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: 'stale' };
  const expected = Buffer.from(sign(secret, id, timestamp, body), 'base64');
  for (const part of sigHeader.split(' ')) {
    const [version, value] = part.split(',', 2);
    if (version !== 'v1' || !value) continue;
    const given = Buffer.from(value, 'base64');
    if (given.length === expected.length && timingSafeEqual(given, expected)) return { ok: true, id };
  }
  return { ok: false, reason: 'bad_signature' };
}
