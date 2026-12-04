import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { personaOf } from '@/lib/engine/persona';
import { userWatches } from '@/lib/items/grant.server';
import { sanitizeLoadout, topFour, type PublicLoadout } from '@/lib/profile/public';
import { pfpPrefix } from '@/lib/profile/public.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadCatalog } from '@/lib/tmdb/details.server';
import type { FilmRef, MiniProfileCard, Privacy } from '@/lib/types';
import { estimateMatch } from './estimate';
import { activeSession, isMuted } from './lobby.server';
import { chatState, followState, relation } from './relation.server';

/** MiniProfileCard versi API: pfp boleh null (belum pasang), dekorasi = slug item. */
export type LobbyCard = Omit<MiniProfileCard, 'loadout'> & { loadout: { pfp: PublicLoadout['pfp']; decorationId: string | null } };

export interface LobbyCardResponse {
  card: LobbyCard;
  avatar: PublicLoadout;
  chat: ReturnType<typeof chatState>;
  actions: { follow: boolean; chat: boolean; invite: boolean; block: boolean; report: boolean };
  next: { inviteToBlend: { method: 'POST'; href: string } };
}

const asPrivacy = (raw: unknown): Privacy => {
  const p = (raw ?? {}) as Partial<Privacy>;
  return { showInLobby: p.showInLobby === true, shelf: p.shelf ?? 'private', chat: p.chat ?? 'nobody' };
};

/**
 * Boleh buka kartu orang lain di Lobi kalau: kartu sendiri, ATAU target yang mulai duluan (target follow viewer / target
 * minta chat ke viewer) atau obrolan udah aktif, ATAU satu instance dan target milih `showInLobby`. Viewer yang follow
 * sepihak NGGAK cukup (kalau cukup, follow jadi jalan pintas nembus `showInLobby: false`). Di bawah 18 dipaksa
 * `showInLobby: false` (trigger), jadi kartunya nggak bisa dibuka orang asing. Saling blokir / nggak memenuhi = 404
 * (alasannya nggak dibocorin). `target` wajib uuid yang udah divalidasi zod (dipakai di filter PostgREST).
 */
async function cardContext(viewer: string, target: string) {
  const db = createAdminClient();
  const self = viewer === target;
  const [{ data: p, error }, { data: v, error: vError }, rel, viewerSession, targetSession, viewerMuted] = await Promise.all([
    db.from('profiles').select('username, verified, is_adult, privacy, loadout').eq('id', target).maybeSingle(),
    db.from('profiles').select('is_adult').eq('id', viewer).maybeSingle(),
    self ? Promise.resolve(null) : relation(viewer, target),
    activeSession(viewer),
    self ? Promise.resolve(null) : activeSession(target),
    isMuted(viewer),
  ]);
  if (error ?? vError) throw error ?? vError;
  if (!p?.verified || !p.username || (rel && rel.blocked)) throw new HttpError('not_found', 404);

  const privacy = asPrivacy(p.privacy);
  const follow = rel ? followState(rel) : 'none';
  const chat = rel ? chatState(rel, viewer) : { status: 'none' as const, id: null };
  const sameInstance = Boolean(viewerSession && targetSession && viewerSession.topic === targetSession.topic);
  const related = Boolean(rel && (rel.targetFollows || chat.status === 'accepted' || chat.status === 'pending_in'));
  if (!self && !related && !(sameInstance && privacy.showInLobby)) throw new HttpError('not_found', 404);
  return { db, self, p: { ...p, username: p.username }, viewerAdult: v?.is_adult === true, viewerSession, targetSession, viewerMuted, privacy, follow, chat, sameInstance };
}

/** Kartu orang lain di Lobi (aturan buka: cardContext). Data publik doang; top 4 cuma kalau target 18+ dan Rak Film-nya kebuka. */
export async function lobbyCard(viewer: string, target: string): Promise<LobbyCardResponse> {
  const { db, self, p, viewerAdult, viewerSession, targetSession, viewerMuted, privacy, follow, chat, sameInstance } = await cardContext(viewer, target);

  const shelfVisible = p.is_adult && (self || privacy.shelf === 'public' || (privacy.shelf === 'mutuals' && follow === 'mutual'));
  const sessionPersona = self ? viewerSession?.persona : targetSession?.persona;
  let top4: FilmRef[] = [];
  let persona = sessionPersona ?? null;
  if (shelfVisible || !persona) {
    const watches = await userWatches(target);
    const catalog = await loadCatalog(watches.map((w) => w.tmdbId));
    if (shelfVisible) top4 = topFour(watches, catalog);
    persona ??= personaOf({ watches }, catalog);
  }

  let viewerRatings = new Map<number, number | null>();
  if (!self && top4.length) {
    const { data: rows, error: wError } = await db
      .from('watches')
      .select('tmdb_id, rating')
      .eq('user_id', viewer)
      .in(
        'tmdb_id',
        top4.map((f) => f.tmdbId),
      );
    if (wError) throw wError;
    viewerRatings = new Map((rows ?? []).map((r) => [r.tmdb_id, r.rating === null ? null : Number(r.rating)]));
  }

  const bothAdult = p.is_adult && viewerAdult;
  const canChat =
    !self &&
    bothAdult &&
    (chat.status === 'accepted' ||
      chat.status === 'pending_in' ||
      (chat.status !== 'declined' && (privacy.chat === 'requests' || (privacy.chat === 'mutuals' && follow === 'mutual'))));
  const avatar = sanitizeLoadout(p.loadout, pfpPrefix());

  return {
    card: {
      userId: target,
      username: p.username,
      loadout: { pfp: avatar.pfp, decorationId: avatar.decoration },
      persona,
      top4,
      estimatedMatch: self ? undefined : estimateMatch({ viewerPersona: viewerSession?.persona ?? null, targetPersona: persona, top4: top4.map((f) => f.tmdbId), viewerRatings }),
      follow,
      canChat,
      shelfVisible,
    },
    avatar,
    chat,
    actions: {
      follow: !self && bothAdult,
      chat: canChat && !viewerMuted,
      invite: !self && sameInstance && !viewerMuted,
      block: !self,
      report: !self,
    },
    next: { inviteToBlend: { method: 'POST', href: self ? '/api/blends' : `/api/lobby/invite/${target}` } },
  };
}

/**
 * Follow & minta chat cuma ke orang yang kartunya kebuka buat lu (aturan cardContext), jadi uuid dari roster doang
 * nggak cukup. Kartu yang nggak kebuka = 404, sama persis kayak orangnya nggak ada / ngeblokir lu.
 */
export async function assertCardOpen(viewer: string, target: string): Promise<void> {
  if (viewer === target) throw new HttpError('invalid_target', 400);
  await cardContext(viewer, target);
}

/** Ajak Blend dari Lobi: kartu target wajib kebuka DAN dua-duanya satu instance. Balik username target. */
export async function assertInviteTarget(viewer: string, target: string): Promise<{ username: string }> {
  if (viewer === target) throw new HttpError('invalid_target', 400);
  const ctx = await cardContext(viewer, target);
  if (!ctx.sameInstance) throw new HttpError('not_in_lobby', 409);
  if (ctx.viewerMuted) throw new HttpError('muted', 403);
  return { username: ctx.p.username };
}
