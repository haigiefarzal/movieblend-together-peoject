import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { personaOf } from '@/lib/engine/persona';
import { userWatches } from '@/lib/items/grant.server';
import { sanitizeLoadout, type PublicLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { LobbySessionRow } from '@/lib/supabase/database.types';
import { loadCatalog } from '@/lib/tmdb/details.server';
import type { RoomKind } from '@/lib/types';
import { broadcast, inboxTopic, sysTopic } from './realtime.server';

export const SESSION_TTL_SECONDS = 120;
export const HEARTBEAT_SECONDS = 45;

export type Eligibility = 'ok' | 'age_required' | 'lobby_closed' | 'needs_verification';

const nowIso = () => new Date().toISOString();

/** Sesi aktif (belum kedaluwarsa) atau null. */
export async function activeSession(userId: string): Promise<LobbySessionRow | null> {
  const { data, error } = await createAdminClient()
    .from('lobby_sessions')
    .select('*')
    .eq('user_id', userId)
    .gt('expires_at', nowIso())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function requireSession(userId: string): Promise<LobbySessionRow> {
  const session = await activeSession(userId);
  if (!session) throw new HttpError('not_in_lobby', 409);
  return session;
}

export async function isMuted(userId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from('lobby_mutes')
    .select('muted_until')
    .eq('user_id', userId)
    .gt('muted_until', nowIso())
    .maybeSingle();
  if (error) throw error;
  return data?.muted_until ?? null;
}

/** GET /api/lobby: boleh masuk atau nggak (dan kenapa), daftar ruang + jumlah online, sesi sendiri, status mute. */
export async function lobbyState(userId: string) {
  const db = createAdminClient();
  const [profile, rooms, sessions, session, mutedUntil] = await Promise.all([
    db.from('profiles').select('verified, is_adult, birth_year, age_confirmed_at').eq('id', userId).maybeSingle(),
    db.from('lobby_rooms').select('id, kind, genre_id, capacity, sort').eq('active', true).order('sort'),
    // Dihitung di SQL: ambil semua baris sesi kena batas 1000 baris PostgREST (angka salah pas ramai).
    db.rpc('lobby_room_online'),
    activeSession(userId),
    isMuted(userId),
  ]);
  for (const r of [profile, rooms, sessions]) if (r.error) throw r.error;
  const p = profile.data;
  const eligibility: Eligibility = !p?.age_confirmed_at
    ? 'age_required'
    : p.birth_year === null
      ? 'lobby_closed'
      : !p.verified
        ? 'needs_verification'
        : 'ok';
  const online = new Map<string, number>();
  for (const s of sessions.data ?? []) online.set(s.room_id, s.online);
  return {
    eligibility,
    isAdult: p?.is_adult === true,
    rooms: (rooms.data ?? []).map((r) => ({
      id: r.id,
      kind: r.kind as RoomKind,
      genreId: r.genre_id,
      capacity: r.capacity,
      online: online.get(r.id) ?? 0,
    })),
    session: session ? sessionView(session) : null,
    mutedUntil,
  };
}

function sessionView(s: LobbySessionRow) {
  return {
    roomId: s.room_id,
    instance: s.instance,
    topic: s.topic,
    sysTopic: sysTopic(s.topic),
    inbox: inboxTopic(s.user_id),
    expiresAt: s.expires_at,
    ttlSeconds: SESSION_TTL_SECONDS,
    heartbeatSeconds: HEARTBEAT_SECONDS,
  };
}

/** Masuk / pindah ruang. Persona dihitung sekali di sini (dipakai kartu & perkiraan cocok). */
export async function joinRoom(userId: string, roomId: string) {
  const db = createAdminClient();
  const watches = await userWatches(userId);
  const persona = watches.length ? personaOf({ watches }, await loadCatalog(watches.map((w) => w.tmdbId))) : null;
  const { data, error } = await db.rpc('lobby_join', { p_user: userId, p_room: roomId, p_persona: persona, p_ttl_seconds: SESSION_TTL_SECONDS });
  if (error) throw error;
  const r = data as { status?: string; instance?: number; topic?: string; expiresAt?: string } | null;
  switch (r?.status) {
    case 'ok':
      return sessionView({
        user_id: userId,
        room_id: roomId,
        instance: r.instance ?? 0,
        topic: r.topic ?? '',
        persona,
        joined_at: nowIso(),
        expires_at: r.expiresAt ?? nowIso(),
      });
    case 'age_required':
      throw new HttpError('age_required', 403);
    case 'lobby_closed':
      throw new HttpError('lobby_closed', 403);
    case 'needs_verification':
      throw new HttpError('needs_verification', 403);
    case 'room_not_found':
      throw new HttpError('room_not_found', 404);
    case 'room_full':
      throw new HttpError('room_full', 409);
    default:
      throw new Error(`lobby_join: ${r?.status ?? 'null'}`);
  }
}

/** Perpanjang sesi. Udah kedaluwarsa -> 409 session_expired (client masuk lagi lewat /join). */
export async function heartbeat(userId: string) {
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const { data, error } = await createAdminClient()
    .from('lobby_sessions')
    .update({ expires_at: expiresAt })
    .eq('user_id', userId)
    .gt('expires_at', nowIso())
    .select('topic');
  if (error) throw error;
  if (!data?.length) throw new HttpError('session_expired', 409);
  return { expiresAt };
}

export async function leave(userId: string) {
  const { error } = await createAdminClient().from('lobby_sessions').delete().eq('user_id', userId);
  if (error) throw error;
}

/** Emote lewat server (bukan broadcast client), biar mute & batas kirim berlaku. Anak di bawah 18 boleh. */
export async function sendEmote(userId: string, emote: string) {
  const session = await requireSession(userId);
  if (await isMuted(userId)) throw new HttpError('muted', 403);
  await broadcast(sysTopic(session.topic), 'emote', { userId, emote, at: nowIso() });
}

/**
 * Wujud karakter buat digambar di panggung, nggak lebih. Foto profil & dekorasi sengaja nggak ikut: roster kebaca semua
 * orang di instance (termasuk yang kartunya privat / di bawah 18), jadi isinya cuma yang emang udah keliatan di layar.
 */
export type RosterAvatar = Pick<PublicLoadout, 'hair' | 'outfit' | 'pose' | 'skinTone' | 'equipped'>;

export function rosterAvatar(loadout: PublicLoadout): RosterAvatar {
  const { hair, outfit, pose, skinTone, equipped } = loadout;
  return { hair, outfit, pose, skinTone, equipped };
}

export interface RosterEntry {
  userId: string;
  avatar: RosterAvatar;
  signatureColor: string | null;
}

/**
 * Siapa aja di instance gua + wujud karakternya (tanpa username: itu lewat kartu). B7 cuma gambar avatar yang ada di
 * sini, jadi payload presence palsu dari client nggak bisa munculin orang yang nggak ada.
 */
export async function roster(userId: string): Promise<RosterEntry[]> {
  const db = createAdminClient();
  const session = await requireSession(userId);
  const { data: members, error } = await db.from('lobby_sessions').select('user_id').eq('topic', session.topic).gt('expires_at', nowIso());
  if (error) throw error;
  const ids = (members ?? []).map((m) => m.user_id);
  if (!ids.length) return [];
  const { data: profiles, error: pError } = await db.from('profiles').select('id, loadout, signature_color').in('id', ids);
  if (pError) throw pError;
  const prefix = pfpPrefix();
  return (profiles ?? []).map((p) => ({ userId: p.id, avatar: rosterAvatar(sanitizeLoadout(p.loadout, prefix)), signatureColor: p.signature_color }));
}
