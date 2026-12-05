import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { BillingAction } from './events';

/** Jalanin aksi dari webhook terverifikasi lewat fungsi database (atomik + idempotent per event id). */
export async function applyBillingAction(eventId: string, action: Exclude<BillingAction, { kind: 'ignore' }>): Promise<string> {
  const db = createAdminClient();
  const { data, error } =
    action.kind === 'grant'
      ? await db.rpc('billing_grant', {
          p_event_id: eventId,
          p_type: action.type,
          p_user: action.userId,
          p_polar_product: action.polarProductId,
          p_order: action.orderId,
        })
      : action.kind === 'partial_refund'
        ? await db.rpc('billing_partial_refund', {
            p_event_id: eventId,
            p_type: action.type,
            p_order: action.orderId,
            p_refunded: action.refunded,
            p_net: action.net,
          })
        : await db.rpc('billing_revoke', { p_event_id: eventId, p_type: action.type, p_order: action.orderId });
  if (error) throw error;
  return data;
}
