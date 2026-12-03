import { NextResponse, type NextRequest } from 'next/server';
import { fail } from '@/lib/api/http';
import { billingConfig } from '@/lib/billing/config.server';
import { toAction } from '@/lib/billing/events';
import { verifyWebhook } from '@/lib/billing/signature';
import { applyBillingAction } from '@/lib/billing/webhook.server';

const MAX_BODY = 64 * 1024;

/**
 * Webhook Polar. Urutan: tanda tangan dicek DULU (pakai body mentah), baru JSON-nya dibaca.
 * Idempotent: webhook-id dicatat di database; kiriman ulang dijawab 200 tanpa ngasih item lagi.
 */
export async function POST(request: NextRequest) {
  const config = billingConfig();
  if (!config) return fail('billing_disabled', 404);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return fail('too_large', 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail('too_large', 413);

  const verified = verifyWebhook(config.webhookSecret, request.headers, raw);
  if (!verified.ok) return fail('invalid_signature', 401);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return fail('invalid_json', 400);
  }
  const action = toAction(payload);
  if (!action) return fail('invalid_body', 400);
  if (action.kind === 'ignore') return NextResponse.json({ result: 'ignored', reason: action.reason }, { status: 202 });

  try {
    const result = await applyBillingAction(verified.id, action);
    return NextResponse.json({ result });
  } catch (error) {
    // 500 -> Polar kirim ulang nanti (mis. produk belum didaftarin di tabel products).
    console.error('billing webhook failed', error instanceof Error ? error.message : error);
    return fail('unavailable', 500);
  }
}
