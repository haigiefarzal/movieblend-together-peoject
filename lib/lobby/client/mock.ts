import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';
import type { FilmRef } from '@/lib/types';
import { seedOf } from './engine';
import { findPath } from './pathfind';
import { roomMap, spawnPoint, walkable } from './rooms';
import type {
  ChatList,
  ChatMessage,
  InboxHandlers,
  LobbyCardResponse,
  LobbyRoom,
  LobbySession,
  LobbyState,
  LobbyTransport,
  RoomHandlers,
  RosterEntry,
} from './types';

/**
 * Transport tiruan Lobi (B7, Orang B tiruan/haigie): bot lokal yang jalan-jalan + emote, kartu dan obrolan contoh. Dipakai
 * fixture `/styleguide/views/lobby*` dan buat ngecek UI tanpa Supabase. Deterministik (PRNG ber-seed) biar screenshot QA
 * stabil. Nggak pernah dipakai di halaman /lobby asli.
 */

export type MockScenario = 'ok' | 'age' | 'closed' | 'verify' | 'minor' | 'muted' | 'full';

export const MOCK_SELF = '00000000-0000-4000-8000-000000000001';
const bot = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const film = (tmdbId: number, title: string, year: number): FilmRef => ({ tmdbId, title, year, letterboxdTitle: title, posterPath: `/mb-fixture-${tmdbId}.jpg` });

interface Bot {
  id: string;
  username: string;
  loadout: PublicLoadout;
  signatureColor: string;
  persona: string;
  /** Kartu bisa dibuka? (false = 404 "profil privat", kayak anak 13–17 atau `showInLobby: false`). */
  open: boolean;
  adult: boolean;
  top4: FilmRef[];
  match?: number;
  follow: 'none' | 'following' | 'mutual';
  chat: LobbyCardResponse['chat'];
}

const L = (over: Partial<PublicLoadout>): PublicLoadout => ({ ...DEFAULT_LOADOUT, ...over });
/** Sama dengan `rosterAvatar` di server: roster cuma bawa wujud karakter (tanpa PFP / dekorasi). */
const stage = ({ hair, outfit, pose, skinTone, equipped }: PublicLoadout): RosterEntry['avatar'] => ({ hair, outfit, pose, skinTone, equipped });

export const MOCK_SELF_LOADOUT = L({ hair: 'curly', outfit: 'hoodie', equipped: { head: 'director-cap' } });

const BOTS: Bot[] = [
  {
    id: bot(1),
    username: 'nightowl_reels',
    loadout: L({ hair: 'bob', outfit: 'cardigan', skinTone: '#8D5B3E' }),
    signatureColor: '#198294',
    persona: 'a24Devotee',
    open: true,
    adult: true,
    top4: [film(9001, 'Lanterns Over the Harbor', 2023), film(9002, 'The Quiet Projectionist', 2021), film(9003, 'Kites for the Lighthouse', 2022), film(9004, 'Afterglow Motel', 2019)],
    match: 78,
    follow: 'none',
    chat: { status: 'none', id: null },
  },
  {
    id: bot(2),
    username: 'mara_screens',
    loadout: L({ hair: 'long', outfit: 'denim-jacket', skinTone: '#E8B894' }),
    signatureColor: '#A12A7B',
    persona: 'horrorGremlin',
    open: true,
    adult: true,
    top4: [],
    match: 54,
    follow: 'mutual',
    chat: { status: 'accepted', id: '00000000-0000-4000-8000-0000000000c1' },
  },
  {
    id: bot(3),
    username: 'ghibli_rin',
    loadout: L({ hair: 'bun', outfit: 'overalls', skinTone: '#C68863' }),
    signatureColor: '#663698',
    persona: 'ghibliGuardian',
    open: true,
    adult: true,
    top4: [],
    match: 66,
    follow: 'none',
    chat: { status: 'pending_in', id: '00000000-0000-4000-8000-0000000000c2' },
  },
  { id: bot(4), username: '', loadout: L({ hair: 'buzz', outfit: 'turtleneck', skinTone: '#5C3A28' }), signatureColor: '#E9462E', persona: 'eclectic', open: false, adult: false, top4: [], follow: 'none', chat: { status: 'none', id: null } },
  { id: bot(5), username: '', loadout: L({ hair: 'default', outfit: 'default-outfit', skinTone: '#F1C9A5' }), signatureColor: '#2C5C8B', persona: 'eclectic', open: false, adult: true, top4: [], follow: 'none', chat: { status: 'none', id: null } },
  {
    id: bot(6),
    username: 'popcorn_pilot',
    loadout: L({ hair: 'curly', outfit: 'turtleneck', skinTone: '#A86B4C' }),
    signatureColor: '#ED7524',
    persona: 'eclectic',
    open: true,
    adult: true,
    top4: [],
    match: 41,
    follow: 'following',
    chat: { status: 'none', id: null },
  },
];

const ROOMS: LobbyRoom[] = [
  { id: 'main', kind: 'main', genreId: null, capacity: 30, online: 7 },
  { id: 'trailer', kind: 'trailer', genreId: null, capacity: 30, online: 12 },
  { id: 'horror', kind: 'genre', genreId: 27, capacity: 30, online: 4 },
  { id: 'animation', kind: 'genre', genreId: 16, capacity: 30, online: 9 },
];

const ok = <T>(data: T, status = 200) => Promise.resolve({ ok: true as const, data, status });
const fail = (code: string, status: number) => Promise.resolve({ ok: false as const, code, status });

/**
 * Titik awal bot: tile yang bisa diinjek, ≥ 3,5 tile dari spawn, ≥ 3 tile dari titik muncul kita, ≥ 2,5 tile satu sama lain (biar ruang kelihatan hidup,
 * bukan numpuk di pintu). Deterministik (PRNG), jadi screenshot fixture stabil.
 */
function scatter(map: ReturnType<typeof roomMap>, n: number, random: () => number, avoid: { x: number; y: number }): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const far = (p: { x: number; y: number }, q: { x: number; y: number }, d = 2.5) => Math.hypot(p.x - q.x, p.y - q.y) >= d;
  const spawn = { x: map.spawn.x + 0.5, y: map.spawn.y + 0.5 };
  for (let tries = 0; out.length < n && tries < 400; tries++) {
    const p = { x: Math.floor(random() * map.cols) + 0.5, y: Math.floor(random() * map.rows) + 0.5 };
    if (walkable(map, p.x, p.y) && far(p, spawn, 3.5) && far(p, avoid, 3) && out.every((q) => far(p, q))) out.push(p);
  }
  return out;
}

const T0 = Date.parse('2026-12-15T19:40:00Z');

/** Keadaan awal `GET /api/lobby` versi tiruan (sinkron, buat render server fixture). Mute = waktu tetap biar screenshot stabil. */
export function mockLobbyState(scenario: MockScenario = 'ok'): LobbyState {
  return {
    eligibility: scenario === 'age' ? 'age_required' : scenario === 'closed' ? 'lobby_closed' : scenario === 'verify' ? 'needs_verification' : 'ok',
    isAdult: scenario !== 'minor',
    rooms: ROOMS.map((r) => (scenario === 'full' ? { ...r, online: r.capacity } : r)),
    session: null,
    mutedUntil: scenario === 'muted' ? new Date(T0 + 3 * 3600_000).toISOString() : null,
    next: { inviteToBlend: { method: 'POST', href: '/api/blends' } },
  };
}
const minutesAgo = (m: number) => new Date(T0 - m * 60_000).toISOString();

const MESSAGES: ChatMessage[] = [
  { id: 101, from: 'them', body: 'That candle room is way too good. Did you see the lamp flicker?', flagged: false, createdAt: minutesAgo(14) },
  { id: 102, from: 'me', body: 'Yes! Blend with me after this? I want to see our horror overlap.', flagged: false, createdAt: minutesAgo(12) },
  { id: 103, from: 'them', body: 'Deal. Sending you an invite from my card.', flagged: false, createdAt: minutesAgo(11) },
  { id: 104, from: 'them', body: 'Also, my number is *** if you want to talk outside', flagged: true, createdAt: minutesAgo(9) },
];

export interface MockOptions {
  scenario?: MockScenario;
  /** Bot jalan-jalan sendiri (false = diam, buat screenshot). */
  wander?: boolean;
  /** Kirim satu undangan Blend + permintaan chat ke kotak masuk setelah `inboxDelayMs`. */
  inboxDemo?: boolean;
  inboxDelayMs?: number;
  seed?: number;
}

export function mockTransport(opts: MockOptions = {}): LobbyTransport {
  const scenario = opts.scenario ?? 'ok';
  const random = rng(opts.seed ?? 7);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  let room = 'main';
  let joined = false;
  let isAdult = scenario !== 'minor';
  let eligibility: LobbyState['eligibility'] =
    scenario === 'age' ? 'age_required' : scenario === 'closed' ? 'lobby_closed' : scenario === 'verify' ? 'needs_verification' : 'ok';
  const blocked = new Set<string>();
  const follows = new Map(BOTS.map((b) => [b.id, b.follow]));
  const chats = new Map(BOTS.map((b) => [b.id, b.chat]));
  let roomHandlers: RoomHandlers | null = null;

  const session = (): LobbySession => ({
    roomId: room,
    instance: 1,
    topic: `lobby:${room}:1`,
    sysTopic: `lobby:${room}:1:sys`,
    inbox: `user:${MOCK_SELF}`,
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    ttlSeconds: 120,
    heartbeatSeconds: 45,
  });

  const present = () => BOTS.filter((b) => !blocked.has(b.id));

  const card = (b: Bot): LobbyCardResponse => {
    const follow = follows.get(b.id) ?? 'none';
    const chat = chats.get(b.id) ?? { status: 'none' as const, id: null };
    const bothAdult = isAdult && b.adult;
    const canChat = bothAdult && chat.status !== 'declined';
    return {
      card: {
        userId: b.id,
        username: b.username,
        loadout: { pfp: null, decorationId: b.id === bot(1) ? 'film-strip' : null },
        persona: b.persona,
        top4: isAdult ? b.top4 : [],
        estimatedMatch: b.match,
        follow,
        canChat,
        shelfVisible: b.top4.length > 0,
      },
      avatar: b.loadout,
      chat,
      actions: { follow: bothAdult, chat: canChat && scenario !== 'muted', invite: scenario !== 'muted', block: true, report: true },
      next: { inviteToBlend: { method: 'POST', href: `/api/lobby/invite/${b.id}` } },
    };
  };

  const chatList = (): ChatList => {
    const item = (b: Bot, status: 'pending' | 'accepted', incoming: boolean, lastMessageAt: string | null) => ({
      id: chats.get(b.id)?.id ?? b.id,
      from: incoming ? b.id : MOCK_SELF,
      to: incoming ? MOCK_SELF : b.id,
      status,
      createdAt: minutesAgo(30),
      lastMessageAt,
      with: { userId: b.id, username: b.username, pfp: null },
    });
    const list: ChatList = { incoming: [], outgoing: [], active: [] };
    if (!isAdult) return list;
    for (const b of present()) {
      const c = chats.get(b.id);
      if (c?.status === 'accepted') list.active.push(item(b, 'accepted', false, b.id === bot(2) ? minutesAgo(9) : null));
      if (c?.status === 'pending_in') list.incoming.push(item(b, 'pending', true, null));
      if (c?.status === 'pending_out') list.outgoing.push(item(b, 'pending', false, null));
    }
    return list;
  };

  function wander(b: Bot, at: { x: number; y: number }) {
    if (!opts.wander) return;
    later(2200 + random() * 3800, () => {
      if (!roomHandlers || blocked.has(b.id)) return;
      const map = roomMap(room);
      let target = at;
      for (let i = 0; i < 12; i++) {
        const x = Math.floor(random() * map.cols) + 0.5;
        const y = Math.floor(random() * map.rows) + 0.5;
        if (walkable(map, x, y) && findPath(map, at, { x, y }).length) {
          target = { x, y };
          break;
        }
      }
      roomHandlers.onMove({ userId: b.id, x: target.x, y: target.y, facing: 's' });
      if (random() < 0.25) {
        const emote = (['wave', 'popcorn', 'high-five'] as const)[Math.floor(random() * 3)]!;
        later(1600, () => roomHandlers?.onEmote({ userId: b.id, emote, at: new Date().toISOString() }));
      }
      wander(b, target);
    });
  }

  return {
    kind: 'mock',
    state: () => ok({ ...mockLobbyState(scenario), eligibility, isAdult, session: joined ? session() : null }),
    confirmAge(birthYear) {
      const age = new Date().getUTCFullYear() - birthYear - 1;
      if (age < 13) {
        eligibility = 'lobby_closed';
        return fail('too_young', 403);
      }
      isAdult = age >= 18;
      eligibility = 'ok';
      return ok({ isAdult });
    },
    join(roomId) {
      if (eligibility !== 'ok') return fail(eligibility, 403);
      if (scenario === 'full') return fail('room_full', 409);
      room = roomId;
      joined = true;
      return ok(session());
    },
    heartbeat: () => ok({ expiresAt: new Date(Date.now() + 120_000).toISOString() }),
    async leave() {
      joined = false;
    },
    roster: () =>
      ok({
        members: [
          { userId: MOCK_SELF, avatar: stage(MOCK_SELF_LOADOUT), signatureColor: '#ED7524' },
          ...present().map((b): RosterEntry => ({ userId: b.id, avatar: stage(b.loadout), signatureColor: b.signatureColor })),
        ],
      }),
    emote(emote) {
      if (scenario === 'muted') return fail('muted', 403);
      later(120, () => roomHandlers?.onEmote({ userId: MOCK_SELF, emote, at: new Date().toISOString() }));
      return ok(undefined, 204);
    },
    card(userId) {
      if (userId === MOCK_SELF) {
        return ok({
          card: { userId, username: 'you_and_popcorn', loadout: { pfp: null, decorationId: null }, persona: 'a24Devotee', top4: [], follow: 'none', canChat: false, shelfVisible: false },
          avatar: MOCK_SELF_LOADOUT,
          chat: { status: 'none', id: null },
          actions: { follow: false, chat: false, invite: false, block: false, report: false },
          next: { inviteToBlend: { method: 'POST', href: '/api/blends' } },
        });
      }
      const b = BOTS.find((x) => x.id === userId);
      if (!b || !b.open || blocked.has(userId)) return fail('not_found', 404);
      return ok(card(b));
    },
    invite(userId) {
      if (scenario === 'muted') return fail('muted', 403);
      return ok({ id: 'mock-invite', url: `/en/invite/mock-${userId.slice(-4)}-token-0000000000000000`, token: 'mock', expiresAt: new Date(T0 + 7 * 86400_000).toISOString(), delivered: true }, 201);
    },
    follow(userId, on) {
      const b = BOTS.find((x) => x.id === userId);
      if (!b) return fail('not_found', 404);
      const theyFollow = b.id === bot(2);
      const next = on ? (theyFollow ? 'mutual' : 'following') : 'none';
      follows.set(userId, next);
      return ok({ follow: next });
    },
    block(userId) {
      blocked.add(userId);
      return ok({ rejoin: true });
    },
    report: () => ok({ id: 'mock-report' }, 201),
    chats: () => ok(chatList()),
    requestChat(userId) {
      const b = BOTS.find((x) => x.id === userId);
      if (!b) return fail('not_found', 404);
      const id = `00000000-0000-4000-8000-0000000000d${userId.slice(-1)}`;
      chats.set(userId, { status: 'pending_out', id });
      return ok({ id, status: 'pending' as const });
    },
    respond(id, accept) {
      const b = BOTS.find((x) => chats.get(x.id)?.id === id);
      if (b) chats.set(b.id, accept ? { status: 'accepted', id } : { status: 'none', id: null });
      return ok({ status: accept ? ('accepted' as const) : ('declined' as const) });
    },
    messages: (id) => ok({ messages: id.endsWith('c1') ? MESSAGES : [], hasMore: false }),
    send: (_id, body) => ok({ message: { id: Date.now(), from: 'me' as const, body: body.trim(), flagged: false, createdAt: new Date().toISOString() } }, 201),

    async connectRoom(s, self, handlers) {
      roomHandlers = handlers;
      handlers.onStatus('connecting');
      const map = roomMap(s.roomId);
      const starts = new Map<string, unknown>();
      const spots = scatter(map, present().length, rng(31 + s.roomId.length), spawnPoint(map, seedOf(self)));
      present().forEach((b, i) => {
        const p = spots[i] ?? spawnPoint(map, 11 + i * 4);
        starts.set(b.id, { x: p.x, y: p.y, facing: (['s', 'e', 'w', 'n'] as const)[i % 4] });
      });
      later(60, () => {
        handlers.onStatus('connected');
        handlers.onSync(starts);
        for (const b of present()) wander(b, starts.get(b.id) as { x: number; y: number });
      });
      return {
        move() {},
        track() {},
        close() {
          roomHandlers = null;
          for (const id of timers) clearTimeout(id);
          timers.clear();
        },
      };
    },

    async connectInbox(_self, handlers: InboxHandlers) {
      if (opts.inboxDemo) {
        later(opts.inboxDelayMs ?? 1500, () =>
          handlers.onBlendInvite({
            from: { userId: bot(1), username: 'nightowl_reels' },
            url: 'https://movieblend.vercel.app/en/invite/mock-invite-token-000000000000000000000',
            relationship: 'bestie',
            expiresAt: new Date(T0 + 7 * 86400_000).toISOString(),
          }),
        );
      }
      return () => {};
    },
  };
}
