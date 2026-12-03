import 'server-only';
import type { PolarServer } from './polar';

/** Fitur bayar mati kecuali BILLING_ENABLED=true DAN env Polar lengkap (izin komersial TMDB dulu). */
export function billingConfig(): { token: string; webhookSecret: string; server: PolarServer } | null {
  if (process.env.BILLING_ENABLED !== 'true') return null;
  const token = process.env.POLAR_ACCESS_TOKEN;
  const webhookSecret = process.env.POLAR_WEBHOOK_SECRET;
  const server: PolarServer = process.env.POLAR_SERVER === 'production' ? 'production' : 'sandbox';
  if (!token || !webhookSecret) return null;
  return { token, webhookSecret, server };
}
