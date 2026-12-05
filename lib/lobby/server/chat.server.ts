import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { track } from '@/lib/ops/track.server';
import { sanitizeLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ChatRequest } from '@/lib/types';
import { assertCardOpen } from './card.server';
import { filterMessage } from './filter';
import { MESSAGE_MAX } from './schemas';
import { broadcast, inboxTopic } from './realtime.server';

type Status = { status?: string; [key: string]: unknown } | null;

const PAGE = 50;

async function usernameOf(userId: string): Promise<string | null> {
  const { data } = await createAdminClient().from('profiles').select('username').eq('id', userId).maybeSingle();
  return data?.username ?? null;
}

function chatFail(status: string | undefined): never {
  switch (status) {
    case 'invalid_target':
      throw new HttpError('invalid_target', 400);
    case 'not_found':
      throw new HttpError('not_found', 404);
    case 'needs_verification':
      throw new HttpError('needs_verification', 403);
    case 'adults_only':
      throw new HttpError('adults_only', 403);
    case 'chat_closed':
      throw new HttpError('chat_closed', 403);
    case 'muted':
      throw new HttpError('muted', 403);
    case 'too_many_requests':
      throw new HttpError('too_many_requests', 409);
    default:
      throw new Error(`chat rpc: ${status ?? 'null'}`);
  }
}

/**
 * Minta chat: kartu penerima wajib kebuka buat lu (assertCardOpen); sisanya (dua-duanya terverifikasi + 18+,
 * privacy.chat penerima, nggak saling blokir, nggak di-mute) dicek di database.
 * Kalau pihak sana udah minta duluan -> langsung 'accepted'. Penerima dikabarin lewat kotak masuk.
 */
export async function requestChat(from: string, to: string): Promise<{ id: string; status: 'pending' | 'accepted' }> {
  await assertCardOpen(from, to);
  const { data, error } = await createAdminClient().rpc('chat_request_create', { p_from: from, p_to: to });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'pending' && r?.status !== 'accepted') chatFail(r?.status);
  const id = String(r.id);
  if (r.created === true) {
    track('chat_requested', from, {});
    await broadcast(inboxTopic(to), 'chat_request', { id, from: { userId: from, username: await usernameOf(from) } });
  } else if (r.autoAccepted === true) {
    track('chat_accepted', from, { auto: true });
    await broadcast(inboxTopic(to), 'chat_accepted', { id });
  }
  return { id, status: r.status };
}

/** Jawab permintaan. Diterima -> peminta dikabarin; ditolak -> diam (nggak ada notifikasi penolakan). */
export async function respondChat(user: string, id: string, accept: boolean): Promise<{ status: 'accepted' | 'declined' }> {
  const { data, error } = await createAdminClient().rpc('chat_request_respond', { p_user: user, p_id: id, p_accept: accept });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'accepted' && r?.status !== 'declined') chatFail(r?.status);
  if (r.status === 'accepted') {
    track('chat_accepted', user, { auto: false });
    await broadcast(inboxTopic(String(r.fromId)), 'chat_accepted', { id });
  }
  return { status: r.status };
}

export interface ChatListItem extends ChatRequest {
  with: { userId: string; username: string | null; pfp: ReturnType<typeof sanitizeLoadout>['pfp'] };
  lastMessageAt: string | null;
}

/** Semua obrolan gua: masuk (pending ke gua), keluar (pending dari gua), aktif. Yang 'blocked'/'declined' nggak muncul. */
export async function listChats(user: string) {
  const db = createAdminClient();
  const { data, error } = await db
    .from('chat_requests')
    .select('id, from_id, to_id, status, created_at, last_message_at')
    .or(`from_id.eq.${user},to_id.eq.${user}`)
    .in('status', ['pending', 'accepted'])
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  const otherIds = [...new Set((data ?? []).map((r) => (r.from_id === user ? r.to_id : r.from_id)))];
  const { data: profiles, error: pError } = otherIds.length
    ? await db.from('profiles').select('id, username, loadout').in('id', otherIds)
    : { data: [], error: null };
  if (pError) throw pError;
  const prefix = pfpPrefix();
  const byId = new Map((profiles ?? []).map((p) => [p.id, { username: p.username, pfp: sanitizeLoadout(p.loadout, prefix).pfp }]));
  const items: ChatListItem[] = (data ?? []).map((r) => {
    const other = r.from_id === user ? r.to_id : r.from_id;
    return {
      id: r.id,
      from: r.from_id,
      to: r.to_id,
      status: r.status as ChatRequest['status'],
      createdAt: r.created_at,
      lastMessageAt: r.last_message_at,
      with: { userId: other, username: byId.get(other)?.username ?? null, pfp: byId.get(other)?.pfp ?? null },
    };
  });
  return {
    incoming: items.filter((i) => i.status === 'pending' && i.to === user),
    outgoing: items.filter((i) => i.status === 'pending' && i.from === user),
    active: items
      .filter((i) => i.status === 'accepted')
      .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt)),
  };
}

/** Obrolan aktif yang gua ikutin, atau 404. */
async function activeChat(user: string, id: string) {
  const { data, error } = await createAdminClient()
    .from('chat_requests')
    .select('id, from_id, to_id')
    .eq('id', id)
    .eq('status', 'accepted')
    .or(`from_id.eq.${user},to_id.eq.${user}`)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError('not_found', 404);
  return data;
}

/** 50 pesan terakhir (atau sebelum `before`), urut lama -> baru. */
export async function messages(user: string, id: string, before?: number) {
  await activeChat(user, id);
  let query = createAdminClient()
    .from('chat_messages')
    .select('id, sender_id, body, flagged, created_at')
    .eq('request_id', id)
    .order('id', { ascending: false })
    .limit(PAGE + 1);
  if (before) query = query.lt('id', before);
  const { data, error } = await query;
  if (error) throw error;
  const rows = data ?? [];
  return {
    messages: rows
      .slice(0, PAGE)
      .reverse()
      .map((m) => ({ id: m.id, from: m.sender_id === user ? ('me' as const) : ('them' as const), body: m.body, flagged: m.flagged, createdAt: m.created_at })),
    hasMore: rows.length > PAGE,
  };
}

/** Kirim pesan: disaring dulu (kata kasar + link disamarkan), baru disimpan & dikirim ke kotak masuk penerima. */
export async function sendMessage(user: string, id: string, raw: string) {
  const { text, flagged } = filterMessage(raw);
  // NFKC di filter bisa manjangin teks (mis. 'ﷺ' jadi 18 karakter): dicek lagi setelah disaring, biar nggak nabrak
  // constraint database (char_length 1..500) dan jadi 503 + alarm palsu.
  if (!text || [...text].length > MESSAGE_MAX) throw new HttpError('invalid_body', 400);
  const { data, error } = await createAdminClient().rpc('chat_send', { p_user: user, p_request: id, p_body: text, p_flagged: flagged });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'ok') chatFail(r?.status);
  const message = { id: Number(r.id), body: text, flagged, createdAt: String(r.createdAt) };
  await broadcast(inboxTopic(String(r.toId)), 'chat_message', { requestId: id, message: { ...message, from: 'them' } });
  track('chat_message', user, { flagged });
  return { message: { ...message, from: 'me' as const } };
}
