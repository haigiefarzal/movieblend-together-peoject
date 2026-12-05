import { routing } from '@/i18n/routing';
import type { Relationship } from '@/lib/types';
import type { ChatMessage } from './types';

/**
 * Event kotak masuk pribadi (`user:<uid>`, kontrak A7). Yang nulis ke channel ini cuma server, tapi bentuknya tetap dicek
 * di sini sebelum dipakai UI: id wajib uuid, username wajib bentuk username Letterboxd, link undangan cuma diambil
 * path-nya kalau persis `/<locale>/invite/<token>` (jadi link selalu ke situs sendiri), teks pesan cuma dirender sebagai
 * teks biasa. Payload yang nggak cocok = dibuang (null).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Username Letterboxd (huruf, angka, garis bawah; batas longgar). */
const USERNAME = /^[A-Za-z0-9_]{1,30}$/;
const RELATIONSHIPS: readonly Relationship[] = ['bestie', 'partner', 'rival', 'family'];
const INVITE_PATH = /^\/([a-z]{2}(?:-[A-Z]{2})?)\/invite\/[A-Za-z0-9_-]{16,128}$/;

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const uuid = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null);
const username = (v: unknown): string | null => (typeof v === 'string' && USERNAME.test(v) ? v : null);
const iso = (v: unknown): string | null => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null);

export interface InboxPerson {
  userId: string;
  username: string | null;
}

function person(v: unknown): InboxPerson | null {
  const o = obj(v);
  const id = uuid(o?.userId);
  return id ? { userId: id, username: username(o?.username) } : null;
}

export function chatRequestEvent(raw: unknown): { id: string; from: InboxPerson } | null {
  const o = obj(raw);
  const id = uuid(o?.id);
  const from = person(o?.from);
  return id && from ? { id, from } : null;
}

export function chatAcceptedEvent(raw: unknown): { id: string } | null {
  const id = uuid(obj(raw)?.id);
  return id ? { id } : null;
}

export function chatMessageEvent(raw: unknown): { requestId: string; message: ChatMessage } | null {
  const o = obj(raw);
  const requestId = uuid(o?.requestId);
  const m = obj(o?.message);
  if (!requestId || !m) return null;
  const id = typeof m.id === 'number' && Number.isSafeInteger(m.id) && m.id > 0 ? m.id : null;
  const body = typeof m.body === 'string' && m.body.length > 0 && m.body.length <= 2000 ? m.body : null;
  const createdAt = iso(m.createdAt);
  if (id === null || body === null || !createdAt) return null;
  // Lewat kotak masuk sendiri = selalu pesan dari pihak sana.
  return { requestId, message: { id, from: 'them', body, flagged: m.flagged === true, createdAt } };
}

export interface BlendInviteEvent {
  from: InboxPerson;
  /** Path relatif di situs ini (`/<locale>/invite/<token>`), bukan URL penuh dari payload. */
  path: string;
  relationship: Relationship;
  expiresAt: string;
}

export function blendInviteEvent(raw: unknown): BlendInviteEvent | null {
  const o = obj(raw);
  const from = person(o?.from);
  const relationship = RELATIONSHIPS.find((r) => r === o?.relationship) ?? null;
  const expiresAt = iso(o?.expiresAt);
  const path = invitePath(o?.url);
  return from && relationship && expiresAt && path ? { from, path, relationship, expiresAt } : null;
}

/** Ambil path undangan dari URL server. Host diabaikan (situs preview/produksi beda host), yang dipakai cuma path-nya. */
export function invitePath(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 512) return null;
  let parsed: URL;
  try {
    parsed = new URL(url, 'https://movieblend.invalid');
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.search || parsed.hash) return null;
  const m = INVITE_PATH.exec(parsed.pathname);
  return m && (routing.locales as readonly string[]).includes(m[1]!) ? parsed.pathname : null;
}

/**
 * Gabung pesan (riwayat dari server + yang nyampe lewat kotak masuk): tanpa dobel id, urut waktu kirim (lalu id biar
 * stabil). Dipakai pas pesan Realtime nyampe sebelum fetch riwayat pertama selesai: pesan itu ditahan dulu, bukan dibuang.
 */
export function mergeMessages(base: readonly ChatMessage[], extra: readonly ChatMessage[]): ChatMessage[] {
  const seen = new Set(base.map((m) => m.id));
  const added = extra.filter((m) => !seen.has(m.id) && (seen.add(m.id), true));
  if (!added.length) return [...base];
  return [...base, ...added].sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.createdAt < b.createdAt ? -1 : 1));
}
