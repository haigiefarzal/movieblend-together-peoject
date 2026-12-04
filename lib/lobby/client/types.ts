import type { ApiResult } from '@/app/[locale]/_lib/api';
import type { LobbyCardResponse } from '@/lib/lobby/server/card.server';
import type { ChatListItem, listChats, messages, requestChat, respondChat, sendMessage } from '@/lib/lobby/server/chat.server';
import type { joinRoom, lobbyState, RosterEntry } from '@/lib/lobby/server/lobby.server';
import type { inviteFromLobby } from '@/lib/lobby/server/social.server';
import type { Relationship } from '@/lib/types';
import type { PositionPayload } from './presence';

/**
 * Bentuk data Lobi di sisi client (B7, Orang B tiruan/haigie). Semua diturunin dari tipe fungsi server A7 (`import type`
 * doang, kode server nggak ikut ke bundle), jadi kalau kontrak A berubah, typecheck B ikut merah.
 */

export type LobbyState = Awaited<ReturnType<typeof lobbyState>> & { next: { inviteToBlend: { method: 'POST'; href: string } } };
export type Eligibility = LobbyState['eligibility'];
export type LobbyRoom = LobbyState['rooms'][number];
export type LobbySession = Awaited<ReturnType<typeof joinRoom>>;
export type { LobbyCardResponse, RosterEntry, ChatListItem };
export type LobbyCard = LobbyCardResponse['card'];
export type ChatStatus = LobbyCardResponse['chat']['status'];
export type ChatList = Awaited<ReturnType<typeof listChats>>;
export type ChatPage = Awaited<ReturnType<typeof messages>>;
export type ChatMessage = ChatPage['messages'][number];
export type InviteResult = Awaited<ReturnType<typeof inviteFromLobby>>;
export type FollowState = LobbyCard['follow'];

/** Sama dengan `REPORT_REASONS` / `REPORT_CONTEXTS` di lib/lobby/server/schemas.ts (dites sama persis). */
export const REPORT_REASONS = ['spam', 'harassment', 'hate', 'sexual', 'minor_safety', 'impersonation', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportContext = 'lobby' | 'chat' | 'profile';
export interface ReportInput {
  userId: string;
  context: ReportContext;
  reason: ReportReason;
  messageId?: number;
  note?: string;
}

/** Event dari Realtime yang udah dibersihin (inbox.ts / presence.ts). */
export interface RoomHandlers {
  /** Presence sync: userId (key presence) → payload terakhir (BELUM dibersihin; dibersihin di engine pakai peta ruang). */
  onSync(present: Map<string, unknown>): void;
  /** Broadcast posisi dari client lain (payload mentah). */
  onMove(raw: unknown): void;
  /** Event `emote` dari server di sysTopic (payload mentah). */
  onEmote(raw: unknown): void;
  onStatus(status: 'connecting' | 'connected' | 'reconnecting'): void;
}

export interface RoomLink {
  /** Kirim tujuan jalan (dibatasi 100 ms di pemanggil). */
  move(p: PositionPayload & { userId: string }): void;
  /** Posisi diam terakhir (buat yang baru masuk). */
  track(p: PositionPayload): void;
  close(): void;
}

export interface InboxHandlers {
  onChatRequest(raw: unknown): void;
  onChatAccepted(raw: unknown): void;
  onChatMessage(raw: unknown): void;
  onBlendInvite(raw: unknown): void;
}

/** Semua yang dipakai UI Lobi. Versi asli = HTTP + Supabase Realtime; versi tiruan = bot lokal (fixture & dev tanpa Supabase). */
export interface LobbyTransport {
  readonly kind: 'live' | 'mock';
  state(): Promise<ApiResult<LobbyState>>;
  confirmAge(birthYear: number): Promise<ApiResult<{ isAdult: boolean }>>;
  join(roomId: string): Promise<ApiResult<LobbySession>>;
  heartbeat(): Promise<ApiResult<{ expiresAt: string }>>;
  /** `keepalive` = dipanggil pas halaman ditutup. */
  leave(keepalive?: boolean): Promise<void>;
  roster(): Promise<ApiResult<{ members: RosterEntry[] }>>;
  emote(emote: string): Promise<ApiResult<undefined>>;
  card(userId: string): Promise<ApiResult<LobbyCardResponse>>;
  invite(userId: string, body: { relationship: Relationship; locale: string }, captcha: string | null): Promise<ApiResult<InviteResult>>;
  follow(userId: string, on: boolean): Promise<ApiResult<{ follow: FollowState }>>;
  block(userId: string): Promise<ApiResult<{ rejoin: boolean }>>;
  report(input: ReportInput, captcha: string | null): Promise<ApiResult<{ id: string }>>;
  chats(): Promise<ApiResult<ChatList>>;
  requestChat(userId: string, captcha: string | null): Promise<ApiResult<Awaited<ReturnType<typeof requestChat>>>>;
  respond(id: string, accept: boolean): Promise<ApiResult<Awaited<ReturnType<typeof respondChat>>>>;
  messages(id: string, before?: number): Promise<ApiResult<ChatPage>>;
  send(id: string, body: string): Promise<ApiResult<Awaited<ReturnType<typeof sendMessage>>>>;
  connectRoom(session: LobbySession, self: string, handlers: RoomHandlers): Promise<RoomLink>;
  connectInbox(self: string, handlers: InboxHandlers): Promise<() => void>;
}
