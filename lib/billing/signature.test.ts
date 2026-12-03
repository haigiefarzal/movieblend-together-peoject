import { describe, expect, it } from 'vitest';
import { sign, TOLERANCE_SECONDS, verifyWebhook } from './signature';

const SECRET = 'polar_whs_test_secret';
const NOW = 1_796_300_000;
const body = JSON.stringify({ type: 'order.paid', data: { id: 'ord_1' } });
const headers = (h: Record<string, string>) => ({ get: (k: string) => h[k] ?? null });
const signed = (extra: Partial<Record<string, string>> = {}, secret = SECRET, ts = NOW, payload = body) =>
  headers({ 'webhook-id': 'evt_1', 'webhook-timestamp': String(ts), 'webhook-signature': `v1,${sign(secret, 'evt_1', ts, payload)}`, ...extra });

describe('tanda tangan webhook (Standard Webhooks)', () => {
  it('tanda tangan asli diterima', () => {
    expect(verifyWebhook(SECRET, signed(), body, NOW)).toEqual({ ok: true, id: 'evt_1' });
  });

  it('secret salah / body diubah / id diubah ditolak', () => {
    expect(verifyWebhook(SECRET, signed({}, 'secret lain'), body, NOW)).toEqual({ ok: false, reason: 'bad_signature' });
    expect(verifyWebhook(SECRET, signed(), body.replace('ord_1', 'ord_2'), NOW)).toMatchObject({ ok: false, reason: 'bad_signature' });
    expect(verifyWebhook(SECRET, signed({ 'webhook-id': 'evt_2' }), body, NOW)).toMatchObject({ ok: false, reason: 'bad_signature' });
  });

  it('kiriman lama (> 5 menit) ditolak biar nggak bisa di-replay', () => {
    const old = NOW - TOLERANCE_SECONDS - 1;
    expect(verifyWebhook(SECRET, signed({}, SECRET, old), body, NOW)).toEqual({ ok: false, reason: 'stale' });
  });

  it('header kurang ditolak', () => {
    expect(verifyWebhook(SECRET, headers({}), body, NOW)).toEqual({ ok: false, reason: 'missing_headers' });
    expect(verifyWebhook(SECRET, signed({ 'webhook-timestamp': 'abc' }), body, NOW)).toMatchObject({ reason: 'missing_headers' });
  });

  it('beberapa tanda tangan (rotasi secret): salah satu cocok cukup', () => {
    const multi = signed({ 'webhook-signature': `v1,AAAA v1,${sign(SECRET, 'evt_1', NOW, body)}` });
    expect(verifyWebhook(SECRET, multi, body, NOW).ok).toBe(true);
  });

  it('format secret whsec_<base64> juga didukung', () => {
    const whsec = `whsec_${Buffer.from('kunci-rahasia').toString('base64')}`;
    expect(verifyWebhook(whsec, signed({}, whsec), body, NOW).ok).toBe(true);
  });
});
