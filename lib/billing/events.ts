import { z } from 'zod';

/**
 * Event Polar yang diproses. Sisanya diabaikan (dijawab 202, nggak dicatat).
 * - order.paid -> kasih entitlement + item
 * - order.refunded dengan status "refunded" (penuh) -> cabut. Refund sebagian nggak nyabut item.
 */
const order = z.object({
  id: z.string().min(1).max(100),
  status: z.string(),
  product_id: z.string().min(1).max(100).nullable().optional(),
  product: z.object({ id: z.string().min(1).max(100) }).nullable().optional(),
  customer: z.object({ external_id: z.string().nullable().optional() }).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

const event = z.object({ type: z.string().max(100), data: z.unknown() });

export type BillingAction =
  | { kind: 'grant'; type: string; orderId: string; polarProductId: string; userId: string }
  | { kind: 'revoke'; type: string; orderId: string }
  | { kind: 'ignore'; type: string; reason: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function toAction(payload: unknown): BillingAction | null {
  const e = event.safeParse(payload);
  if (!e.success) return null;
  const { type } = e.data;
  if (type !== 'order.paid' && type !== 'order.refunded') return { kind: 'ignore', type, reason: 'unhandled_type' };
  const o = order.safeParse(e.data.data);
  if (!o.success) return null;

  if (type === 'order.refunded') {
    return o.data.status === 'refunded' ? { kind: 'revoke', type, orderId: o.data.id } : { kind: 'ignore', type, reason: 'partial_refund' };
  }
  if (o.data.status !== 'paid') return { kind: 'ignore', type, reason: 'not_paid' };
  const polarProductId = o.data.product_id ?? o.data.product?.id;
  // User diambil dari external_customer_id yang server set waktu bikin checkout (fallback metadata dari server juga).
  const userId = o.data.customer?.external_id ?? (typeof o.data.metadata?.userId === 'string' ? o.data.metadata.userId : undefined);
  if (!polarProductId || !userId || !UUID.test(userId)) return { kind: 'ignore', type, reason: 'missing_customer_or_product' };
  return { kind: 'grant', type, orderId: o.data.id, polarProductId, userId };
}
