'use client';

import type { RealtimeChannel, RealtimeChannelOptions } from '@supabase/supabase-js';
import { api } from '@/app/[locale]/_lib/api';
import { TURNSTILE_HEADER } from '@/lib/security/turnstile-names';
import { createClient } from '@/lib/supabase/client';
import { channelQueue, type ChannelQueue } from './channels';
import type { InboxHandlers, LobbySession, LobbyTransport, RoomHandlers, RoomLink } from './types';

/**
 * Transport asli Lobi (B7, Orang B tiruan/haigie): REST `/api/lobby/*` (A7) + Supabase Realtime channel private.
 * - `topic`: presence (key = userId sendiri) + broadcast `pos` (tujuan jalan). Payload orang lain dibersihin di engine.
 * - `sysTopic`: cuma terima event server `emote`.
 * - `user:<uid>`: kotak masuk pribadi (dibersihin di inbox.ts).
 * Token Realtime ikut sesi login (`realtime.setAuth()` sebelum subscribe), RLS di realtime.messages yang jaga siapa boleh apa.
 */

const captcha = (token: string | null): Record<string, string> => (token ? { [TURNSTILE_HEADER]: token } : {});
const enc = encodeURIComponent;

let supabase: ReturnType<typeof createClient> | null = null;
const sb = () => (supabase ??= createClient());
let queue: ChannelQueue<RealtimeChannel, RealtimeChannelOptions> | null = null;
/** Satu antrian buat satu client (lihat channels.ts: topic sama nggak boleh kebuka/ketutup barengan). */
const channels = () => (queue ??= channelQueue<RealtimeChannel, RealtimeChannelOptions>(sb()));

function statusOf(handlers: RoomHandlers) {
  return (status: string) => {
    if (status === 'SUBSCRIBED') handlers.onStatus('connected');
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') handlers.onStatus('reconnecting');
  };
}

/** presenceState() → userId → payload terakhir (meta paling baru buat key itu). */
function flatten(state: Record<string, unknown[]>): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [key, metas] of Object.entries(state)) if (Array.isArray(metas) && metas.length) out.set(key, metas[metas.length - 1]);
  return out;
}

export function httpTransport(): LobbyTransport {
  return {
    kind: 'live',
    state: () => api('/api/lobby'),
    confirmAge: (birthYear) => api('/api/me/age', { body: { birthYear } }),
    join: (roomId) => api('/api/lobby/join', { body: { roomId } }),
    heartbeat: () => api('/api/lobby/heartbeat', { method: 'POST' }),
    async leave(keepalive = false) {
      if (keepalive) {
        // Halaman ditutup: fetch keepalive tetap kekirim (sendBeacon nggak bisa POST JSON kosong dengan header yang sama).
        try {
          await fetch('/api/lobby/leave', { method: 'POST', keepalive: true, credentials: 'same-origin' });
        } catch {
          /* sesi kedaluwarsa sendiri dalam 2 menit */
        }
        return;
      }
      await api('/api/lobby/leave', { method: 'POST' });
    },
    roster: () => api('/api/lobby/roster'),
    emote: (emote) => api('/api/lobby/emote', { body: { emote } }),
    card: (userId) => api(`/api/lobby/card/${enc(userId)}`),
    invite: (userId, body, token) => api(`/api/lobby/invite/${enc(userId)}`, { body, headers: captcha(token) }),
    follow: (userId, on) => api(`/api/lobby/follow/${enc(userId)}`, { method: on ? 'POST' : 'DELETE' }),
    block: (userId) => api(`/api/lobby/block/${enc(userId)}`, { method: 'POST' }),
    report: (input, token) => api('/api/lobby/report', { body: input, headers: captcha(token) }),
    chats: () => api('/api/lobby/chat'),
    requestChat: (userId, token) => api('/api/lobby/chat/requests', { body: { userId }, headers: captcha(token) }),
    respond: (id, accept) => api(`/api/lobby/chat/requests/${enc(id)}`, { body: { accept } }),
    messages: (id, before) => api(`/api/lobby/chat/${enc(id)}/messages${before ? `?before=${before}` : ''}`),
    send: (id, body) => api(`/api/lobby/chat/${enc(id)}/messages`, { body: { body } }),

    async connectRoom(session: LobbySession, self: string, handlers: RoomHandlers): Promise<RoomLink> {
      const client = sb();
      await client.realtime.setAuth();
      handlers.onStatus('connecting');
      const q = channels();
      const room = await q.open(
        session.topic,
        { config: { private: true, presence: { key: self, enabled: true }, broadcast: { self: false } } },
        (ch) =>
          ch
            .on('presence', { event: 'sync' }, () => handlers.onSync(flatten(ch.presenceState() as Record<string, unknown[]>)))
            .on('broadcast', { event: 'pos' }, ({ payload }) => handlers.onMove(payload))
            .subscribe(statusOf(handlers)),
      );
      const sys = await q.open(session.sysTopic, { config: { private: true } }, (ch) =>
        ch.on('broadcast', { event: 'emote' }, ({ payload }) => handlers.onEmote(payload)).subscribe(),
      );
      return {
        move: (p) => void room.send({ type: 'broadcast', event: 'pos', payload: p }),
        track: (p) => void room.track(p),
        close: () => void q.close(room, sys),
      };
    },

    async connectInbox(self: string, handlers: InboxHandlers) {
      const client = sb();
      await client.realtime.setAuth();
      const q = channels();
      const inbox = await q.open(`user:${self}`, { config: { private: true } }, (ch) =>
        ch
          .on('broadcast', { event: 'chat_request' }, ({ payload }) => handlers.onChatRequest(payload))
          .on('broadcast', { event: 'chat_accepted' }, ({ payload }) => handlers.onChatAccepted(payload))
          .on('broadcast', { event: 'chat_message' }, ({ payload }) => handlers.onChatMessage(payload))
          .on('broadcast', { event: 'blend_invite' }, ({ payload }) => handlers.onBlendInvite(payload))
          .subscribe(),
      );
      return () => void q.close(inbox);
    },
  };
}
