import 'server-only';
import { publicEnv } from '@/lib/env';
import { logWarn } from '@/lib/ops/log.server';

/** Kotak masuk pribadi: cuma pemiliknya yang bisa terima (kebijakan di 20261215000002_lobby_realtime.sql). */
export const inboxTopic = (userId: string) => `user:${userId}`;
/** Event server per instance (emote): client cuma bisa baca. */
export const sysTopic = (topic: string) => `${topic}:sys`;

/**
 * Kirim event ke channel private lewat Realtime REST API pakai secret key (cuma server). Gagal = dicatat,
 * nggak ngelempar: data udah kesimpen di database, client tetap bisa ambil lewat API (polling pelan).
 */
export async function broadcast(topic: string, event: string, payload: Record<string, unknown>): Promise<boolean> {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return false;
  try {
    const res = await fetch(`${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: secret, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic, event, payload, private: true }] }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      logWarn('lobby.broadcast', new Error(`broadcast ${res.status}`), { status: res.status });
      return false;
    }
    return true;
  } catch (error) {
    logWarn('lobby.broadcast', error);
    return false;
  }
}
