import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { supabaseBlendRepo } from '@/lib/blend/repo.server';
import { createInvite } from '@/lib/blend/service';
import { publicEnv } from '@/lib/env';
import { track } from '@/lib/ops/track.server';
import { sanitizeLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Relationship } from '@/lib/types';
import { assertCardOpen, assertInviteTarget } from './card.server';
import { broadcast, inboxTopic } from './realtime.server';

type Status = { status?: string; [key: string]: unknown } | null;

/** Status gagal yang sama di semua fungsi database sosial. */
function failFor(status: string | undefined): never {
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
      throw new Error(`lobby rpc: ${status ?? 'null'}`);
  }
}

/** Follow: kartu target wajib kebuka buat lu dulu (assertCardOpen); sisanya (umur, verifikasi, blokir) dicek database. */
export async function follow(viewer: string, target: string): Promise<{ follow: 'following' | 'mutual' }> {
  await assertCardOpen(viewer, target);
  const { data, error } = await createAdminClient().rpc('social_follow', { p_follower: viewer, p_followee: target });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'ok') failFor(r?.status);
  track('follow', viewer, { mutual: r.follow === 'mutual' });
  return { follow: r.follow === 'mutual' ? 'mutual' : 'following' };
}

export async function unfollow(viewer: string, target: string): Promise<{ follow: 'none' }> {
  const { error } = await createAdminClient().from('follows').delete().eq('follower_id', viewer).eq('followee_id', target);
  if (error) throw error;
  return { follow: 'none' };
}

/** Blokir. `rejoin: true` = lu satu instance sama dia: sesi lu dihapus, panggil /api/lobby/join lagi (dapat instance lain). */
export async function block(viewer: string, target: string): Promise<{ rejoin: boolean }> {
  const { data, error } = await createAdminClient().rpc('social_block', { p_blocker: viewer, p_blocked: target });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'ok') failFor(r?.status);
  track('blocked', viewer, {});
  return { rejoin: r.rejoin === true };
}

export async function unblock(viewer: string, target: string) {
  const { error } = await createAdminClient().rpc('social_unblock', { p_blocker: viewer, p_blocked: target });
  if (error) throw error;
}

/** Daftar yang gua blokir (buat halaman pengaturan: buka blokir). */
export async function blockedList(viewer: string) {
  const db = createAdminClient();
  const { data, error } = await db.from('blocks').select('blocked_id, created_at').eq('blocker_id', viewer).order('created_at', { ascending: false });
  if (error) throw error;
  const ids = (data ?? []).map((b) => b.blocked_id);
  const { data: profiles, error: pError } = ids.length ? await db.from('profiles').select('id, username, loadout').in('id', ids) : { data: [], error: null };
  if (pError) throw pError;
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const prefix = pfpPrefix();
  return (data ?? []).map((b) => {
    const p = byId.get(b.blocked_id);
    return { userId: b.blocked_id, username: p?.username ?? null, pfp: p ? sanitizeLoadout(p.loadout, prefix).pfp : null, blockedAt: b.created_at };
  });
}

/**
 * Lapor. Pelapor wajib username Letterboxd terverifikasi (biar nggak gampang keroyokan akun bodong buat auto-mute).
 * Pesan yang dilaporin disalin ke laporan (moderasi). Balik { id }; mute otomatis nggak dikasih tahu ke pelapor.
 */
export async function report(
  reporter: string,
  input: { userId: string; context: string; reason: string; messageId?: number; note?: string },
): Promise<{ id: string }> {
  const db = createAdminClient();
  const { data: me, error: meError } = await db.from('profiles').select('verified').eq('id', reporter).maybeSingle();
  if (meError) throw meError;
  if (!me?.verified) throw new HttpError('needs_verification', 403);
  const { data, error } = await db.rpc('report_create', {
    p_reporter: reporter,
    p_target: input.userId,
    p_context: input.context,
    p_reason: input.reason,
    p_message_id: input.messageId ?? null,
    p_note: input.note ?? null,
  });
  if (error) throw error;
  const r = data as Status;
  if (r?.status !== 'ok') failFor(r?.status);
  track('reported', reporter, { context: input.context, reason: input.reason });
  if (r.muted === true) track('auto_muted', null, { reason: input.reason });
  return { id: String(r.id) };
}

/**
 * Ajak Blend dari Lobi: bikin undangan biasa (sama dengan POST /api/blends) lalu dikirim ke kotak masuk target.
 * Syarat: satu instance, kartu target kebuka buat yang ngajak, nggak saling blokir, nggak lagi di-mute.
 * Di bawah 18 boleh ngajak (CLAUDE.md: emote + Ajak Blend).
 */
export async function inviteFromLobby(viewer: string, target: string, relationship: Relationship, locale: string) {
  await assertInviteTarget(viewer, target);
  const db = createAdminClient();
  const invite = await createInvite(supabaseBlendRepo(), viewer, relationship);
  const url = new URL(`/${locale}/invite/${invite.token}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
  const { data: me } = await db.from('profiles').select('username').eq('id', viewer).maybeSingle();
  const delivered = await broadcast(inboxTopic(target), 'blend_invite', {
    from: { userId: viewer, username: me?.username ?? null },
    url,
    relationship,
    expiresAt: invite.expiresAt,
  });
  track('invite_created', viewer, { relationship, via: 'lobby' });
  track('lobby_invite', viewer, { delivered });
  return { id: invite.id, url, token: invite.token, expiresAt: invite.expiresAt, delivered };
}
