import { NextResponse, type NextRequest } from 'next/server';
import { fail, readText } from '@/lib/api/http';
import { billingConfig } from '@/lib/billing/config.server';
import { toAction } from '@/lib/billing/events';
import { verifyWebhook } from '@/lib/billing/signature';
import { applyBillingAction } from '@/lib/billing/webhook.server';
import { logError } from '@/lib/ops/log.server';
import { track } from '@/lib/ops/track.server';

const MAX_BODY = 64 * 1024;

/**
 * Webhook Polar (sengaja di luar route(): yang dicek tanda tangan, bukan sesi/Origin/rate limit).
 * Urutan: body mentah dibaca dengan batas byte -> tanda tangan dicek DULU -> baru JSON-nya dibaca.
 * Idempotent: webhook-id dicatat di database; kiriman ulang dijawab 200 tanpa ngasih item lagi.
 */
export async function POST(request: NextRequest) {
  const config = billingConfig();
  if (!config) return fail('billing_disabled', 404);
  const raw = await readText(request, MAX_BODY);
  if (!raw.ok) return fail('too_large', 413);

  const verified = verifyWebhook(config.webhookSecret, request.headers, raw.text);
  if (!verified.ok) return fail('invalid_signature', 401);

  let payload: unknown;
  try {
    payload = JSON.parse(raw.text);
  } catch {
    return fail('invalid_json', 400);
  }
  const action = toAction(payload);
  if (!action) return fail('invalid_body', 400);
  if (action.kind === 'ignore') return NextResponse.json({ result: 'ignored', reason: action.reason }, { status: 202 });

  try {
    const result = await applyBillingAction(verified.id, action);
    if (action.kind === 'grant' && result === 'granted') track('purchase', action.userId, { product: action.polarProductId });
    if (action.kind === 'revoke' && result === 'revoked') track('refund', null);
    return NextResponse.json({ result });
  } catch (error) {
    // 500 -> Polar kirim ulang nanti (mis. produk belum didaftarin di tabel products).
    logError('billing.webhook', error, { status: 500 });
    return fail('unavailable', 500);
  }
}
