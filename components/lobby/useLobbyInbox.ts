'use client';

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { blendInviteEvent, chatAcceptedEvent, chatMessageEvent, chatRequestEvent } from '@/lib/lobby/client/inbox';
import type { ChatList, ChatMessage, LobbyTransport } from '@/lib/lobby/client/types';

export type InboxToastInput =
  | { key: string; kind: 'invite'; username: string | null; path: string }
  | { key: string; kind: 'chatRequest'; username: string | null; chatId: string }
  | { key: string; kind: 'chatAccepted'; username: string | null; chatId: string }
  | { key: string; kind: 'message'; username: string | null; chatId: string };

/** `seq` naik tiap kali toast (key sama pun) dikirim ulang: timer tutup-otomatisnya mulai dari awal lagi. */
export type InboxToast = InboxToastInput & { seq: number };

const MAX_TOASTS = 3;

/** Nama lawan bicara dari daftar obrolan (kotak masuk cuma bawa id buat `chat_accepted` / `chat_message`). */
export function chatPartner(list: ChatList | null, chatId: string): string | null {
  if (!list) return null;
  for (const c of [...list.active, ...list.incoming, ...list.outgoing]) if (c.id === chatId) return c.with.username;
  return null;
}

/**
 * Kotak masuk Lobi (`user:<uid>`): undangan Blend, permintaan chat, chat diterima, pesan baru. Semua payload dibersihin
 * `lib/lobby/client/inbox.ts` dulu. Daftar obrolan cuma diambil buat dewasa (server juga nolak `adults_only`).
 * Pesan buat obrolan yang lagi kebuka dikirim ke pendengarnya (`subscribe`) tanpa toast; selain itu jadi hitungan belum
 * dibaca + toast.
 */
export function useLobbyInbox({ transport, self, enabled, adult }: { transport: LobbyTransport; self: string; enabled: boolean; adult: boolean }) {
  const [chats, setChats] = useState<ChatList | null>(null);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<InboxToast[]>([]);
  const listeners = useRef(new Map<string, Set<(m: ChatMessage) => void>>());
  const openThread = useRef<string | null>(null);
  const chatsRef = useRef<ChatList | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    if (!adult) return;
    const r = await transport.chats();
    if (r.ok) {
      chatsRef.current = r.data;
      setChats(r.data);
    }
  }, [transport, adult]);

  const push = useCallback((t: InboxToastInput) => {
    const next: InboxToast = { ...t, seq: ++seq.current };
    setToasts((all) => [next, ...all.filter((x) => x.key !== t.key)].slice(0, MAX_TOASTS));
  }, []);

  const dismiss = useCallback((key: string) => setToasts((all) => all.filter((x) => x.key !== key)), []);

  const onRequest = useEffectEvent((raw: unknown) => {
    const ev = chatRequestEvent(raw);
    if (!ev || !adult) return;
    void refresh();
    push({ key: `req:${ev.id}`, kind: 'chatRequest', username: ev.from.username, chatId: ev.id });
  });
  const onAccepted = useEffectEvent((raw: unknown) => {
    const ev = chatAcceptedEvent(raw);
    if (!ev || !adult) return;
    const name = chatPartner(chatsRef.current, ev.id);
    void refresh();
    push({ key: `acc:${ev.id}`, kind: 'chatAccepted', username: name, chatId: ev.id });
  });
  const onMessage = useEffectEvent((raw: unknown) => {
    const ev = chatMessageEvent(raw);
    if (!ev || !adult) return;
    for (const fn of listeners.current.get(ev.requestId) ?? []) fn(ev.message);
    if (openThread.current === ev.requestId) return;
    setUnread((u) => ({ ...u, [ev.requestId]: Math.min(99, (u[ev.requestId] ?? 0) + 1) }));
    push({ key: `msg:${ev.requestId}`, kind: 'message', username: chatPartner(chatsRef.current, ev.requestId), chatId: ev.requestId });
  });
  const onInvite = useEffectEvent((raw: unknown) => {
    const ev = blendInviteEvent(raw);
    if (!ev) return;
    push({ key: `inv:${ev.path}`, kind: 'invite', username: ev.from.username, path: ev.path });
  });

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let stop: (() => void) | null = null;
    if (adult) {
      void transport.chats().then((r) => {
        if (!alive || !r.ok) return;
        chatsRef.current = r.data;
        setChats(r.data);
      });
    }
    void transport
      .connectInbox(self, {
        onChatRequest: (raw) => onRequest(raw),
        onChatAccepted: (raw) => onAccepted(raw),
        onChatMessage: (raw) => onMessage(raw),
        onBlendInvite: (raw) => onInvite(raw),
      })
      .then((fn) => {
        if (alive) stop = fn;
        else fn();
      })
      .catch(() => {
        // Kotak masuk gagal nyambung: Lobi tetap jalan, daftar obrolan masih bisa di-refresh manual.
      });
    return () => {
      alive = false;
      stop?.();
    };
  }, [enabled, transport, self, adult]);

  const subscribe = useCallback((chatId: string, fn: (m: ChatMessage) => void) => {
    const set = listeners.current.get(chatId) ?? new Set();
    set.add(fn);
    listeners.current.set(chatId, set);
    return () => {
      set.delete(fn);
      if (!set.size) listeners.current.delete(chatId);
    };
  }, []);

  /** Obrolan yang lagi kebuka (null = nggak ada): pesannya nggak jadi toast, hitungan belum dibaca dihapus. */
  const setOpen = useCallback((chatId: string | null) => {
    openThread.current = chatId;
    if (!chatId) return;
    setUnread((u) => {
      if (!u[chatId]) return u;
      const next = { ...u };
      delete next[chatId];
      return next;
    });
    setToasts((all) => all.filter((x) => !(x.kind === 'message' && x.chatId === chatId)));
  }, []);

  const unreadTotal = Object.values(unread).reduce((a, b) => a + b, 0) + (chats?.incoming.length ?? 0);

  return { chats, refresh, unread, unreadTotal, toasts, dismiss, push, subscribe, setOpen };
}

export type LobbyInbox = ReturnType<typeof useLobbyInbox>;
