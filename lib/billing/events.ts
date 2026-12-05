import { z } from 'zod';

/**
 * Event Polar yang diproses. Sisanya diabaikan (dijawab 202, nggak dicatat).
 * - order.paid -> kasih entitlement + item
 * - order.refunded dengan status "refunded" (penuh) -> cabut.
 * - order.refunded dengan status "partially_refunded" -> `billing_partial_refund`: item tetap dipunya, paket koin ditarik
 *   sebanding uang yang balik. `refunded_amount` = total refund order itu sejauh ini, tanpa pajak (pajak di
 *   `refunded_tax_amount`), jadi dibandingin sama `net_amount` (setelah diskon, sebelum pajak). Semua dalam sen.
 */
const order = z.object({
  id: z.string().min(1).max(100),
  status: z.string(),
  net_amount: z.number().int().nonnegative().max(100_000_000).optional(),
  refunded_amount: z.number().int().nonnegative().max(100_000_000).optional(),
  product_id: z.string().min(1).max(100).nullable().optional(),
  product: z.object({ id: z.string().min(1).max(100) }).nullable().optional(),
  customer: z.object({ external_id: z.string().nullable().optional() }).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

const event = z.object({ type: z.string().max(100), data: z.unknown() });

export type BillingAction =
  | { kind: 'grant'; type: string; orderId: string; polarProductId: string; userId: string }
  | { kind: 'revoke'; type: string; orderId: string }
  | { kind: 'partial_refund'; type: string; orderId: string; refunded: number; net: number }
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
    if (o.data.status === 'refunded') return { kind: 'revoke', type, orderId: o.data.id };
    const { refunded_amount: refunded, net_amount: net } = o.data;
    if (o.data.status !== 'partially_refunded' || !refunded || !net) return { kind: 'ignore', type, reason: 'partial_refund_unreadable' };
    // Refund sebesar harga (atau lebih) = penuh, walau statusnya belum "refunded".
    if (refunded >= net) return { kind: 'revoke', type, orderId: o.data.id };
    return { kind: 'partial_refund', type, orderId: o.data.id, refunded, net };
  }
  if (o.data.status !== 'paid') return { kind: 'ignore', type, reason: 'not_paid' };
  const polarProductId = o.data.product_id ?? o.data.product?.id;
  // User diambil dari external_customer_id yang server set waktu bikin checkout (fallback metadata dari server juga).
  const userId = o.data.customer?.external_id ?? (typeof o.data.metadata?.userId === 'string' ? o.data.metadata.userId : undefined);
  if (!polarProductId || !userId || !UUID.test(userId)) return { kind: 'ignore', type, reason: 'missing_customer_or_product' };
  return { kind: 'grant', type, orderId: o.data.id, polarProductId, userId };
}
