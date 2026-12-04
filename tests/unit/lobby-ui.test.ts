import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import { KNOWN_ERRORS } from '@/app/[locale]/_lib/api';
import { CardBody, type Load } from '@/components/lobby/CardSheet';
import { ChatPanel, MessageItem } from '@/components/lobby/ChatPanel';
import { LobbyView } from '@/components/lobby/LobbyView';
import { PeopleList } from '@/components/lobby/PeopleList';
import { RoomPicker } from '@/components/lobby/RoomPicker';
import { chatPartner, type LobbyInbox } from '@/components/lobby/useLobbyInbox';
import { GHOST_MS, LobbyWorld, seedOf } from '@/lib/lobby/client/engine';
import { PUBLIC_FRAMES, publicFrame } from '@/lib/lobby/client/frames';
import { blendInviteEvent, chatAcceptedEvent, chatMessageEvent, chatRequestEvent, invitePath } from '@/lib/lobby/client/inbox';
import { MOCK_SELF, mockLobbyState, mockTransport } from '@/lib/lobby/client/mock';
import { EMOTES } from '@/lib/lobby/client/presence';
import { REPORT_REASONS, type ChatList, type LobbyCardResponse, type RosterEntry } from '@/lib/lobby/client/types';
import { EMOTES as SERVER_EMOTES, REPORT_REASONS as SERVER_REASONS } from '@/lib/lobby/server/schemas';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';

/** Lobi tampilan (B7, Orang B tiruan/haigie): payload kotak masuk, aturan gambar, konstanta = server, render tanpa browser. */

// `Link` next-intl butuh router Next (nggak ada di Node). Ganti `<a>` biasa dengan prefix locale, cukup buat ngecek href.
vi.mock('@/i18n/navigation', async () => {
  const react = await import('react');
  const intl = await import('next-intl');
  type Href = string | { pathname: string; query?: Record<string, string> };
  const toHref = (href: Href, locale: string) =>
    typeof href === 'string' ? `/${locale}${href}` : `/${locale}${href.pathname}${href.query ? `?${new URLSearchParams(href.query)}` : ''}`;
  function Link({ href, children, ...rest }: { href: Href; children?: React.ReactNode } & Record<string, unknown>) {
    return react.createElement('a', { href: toHref(href, intl.useLocale()), ...rest }, children);
  }
  return { Link };
});

const root = join(__dirname, '..', '..');
const U = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const TOKEN = 'AbCdEf0123456789_-xyz';

function render(el: ReactElement, locale: 'en' | 'id' = 'en'): string {
  const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
  return renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));
}

describe('kotak masuk: payload nggak dipercaya', () => {
  it('permintaan chat: id uuid (dikecilin), username aneh = null', () => {
    expect(chatRequestEvent({ id: U(1).toUpperCase(), from: { userId: U(2), username: 'mara_screens' } })).toEqual({
      id: U(1),
      from: { userId: U(2), username: 'mara_screens' },
    });
    expect(chatRequestEvent({ id: U(1), from: { userId: U(2), username: '<img src=x onerror=alert(1)>' } })?.from.username).toBeNull();
    expect(chatRequestEvent({ id: 'nope', from: { userId: U(2) } })).toBeNull();
    expect(chatRequestEvent({ id: U(1), from: 'x' })).toBeNull();
    expect(chatAcceptedEvent({ id: U(3) })).toEqual({ id: U(3) });
    expect(chatAcceptedEvent([U(3)])).toBeNull();
  });

  it('pesan lewat kotak masuk selalu dari pihak sana, bentuknya dicek', () => {
    const ok = chatMessageEvent({ requestId: U(4), message: { id: 7, from: 'me', body: 'hi', flagged: 'yes', createdAt: '2026-12-15T19:00:00Z' } });
    expect(ok).toEqual({ requestId: U(4), message: { id: 7, from: 'them', body: 'hi', flagged: false, createdAt: '2026-12-15T19:00:00Z' } });
    const base = { requestId: U(4), message: { id: 7, body: 'hi', createdAt: '2026-12-15T19:00:00Z' } };
    expect(chatMessageEvent({ ...base, message: { ...base.message, id: 1.5 } })).toBeNull();
    expect(chatMessageEvent({ ...base, message: { ...base.message, id: -1 } })).toBeNull();
    expect(chatMessageEvent({ ...base, message: { ...base.message, body: '' } })).toBeNull();
    expect(chatMessageEvent({ ...base, message: { ...base.message, body: 'x'.repeat(2001) } })).toBeNull();
    expect(chatMessageEvent({ ...base, message: { ...base.message, createdAt: 'kemarin' } })).toBeNull();
    expect(chatMessageEvent({ ...base, requestId: '../x' })).toBeNull();
  });

  it('link undangan: cuma path /<locale>/invite/<token> di situs ini', () => {
    expect(invitePath(`https://movieblend.vercel.app/en/invite/${TOKEN}`)).toBe(`/en/invite/${TOKEN}`);
    expect(invitePath(`/id/invite/${TOKEN}`)).toBe(`/id/invite/${TOKEN}`);
    // Host luar diabaikan: yang dipakai cuma path relatif, jadi link tetap ke situs sendiri.
    expect(invitePath(`https://evil.example/en/invite/${TOKEN}`)).toBe(`/en/invite/${TOKEN}`);
    for (const bad of [
      `javascript:alert(1)//en/invite/${TOKEN}`,
      `data:text/html,/en/invite/${TOKEN}`,
      `/en/invite/${TOKEN}?next=https://evil.example`,
      `/en/invite/${TOKEN}#x`,
      `/en/invite/../../login`,
      `/en/invite/%2e%2e%2f${TOKEN}`,
      `/fr/invite/${TOKEN}`,
      `/en/invite/short`,
      `/en/blend/${TOKEN}`,
      `/en/invite/${TOKEN}/extra`,
      'x'.repeat(600),
      42,
      null,
    ]) {
      expect(invitePath(bad), String(bad)).toBeNull();
    }
  });

  it('undangan Blend: relationship & kedaluwarsa wajib valid', () => {
    const raw = { from: { userId: U(1), username: 'nightowl_reels' }, url: `/en/invite/${TOKEN}`, relationship: 'bestie', expiresAt: '2026-12-22T00:00:00Z' };
    expect(blendInviteEvent(raw)).toEqual({ from: { userId: U(1), username: 'nightowl_reels' }, path: `/en/invite/${TOKEN}`, relationship: 'bestie', expiresAt: raw.expiresAt });
    expect(blendInviteEvent({ ...raw, relationship: 'boss' })).toBeNull();
    expect(blendInviteEvent({ ...raw, url: 'javascript:alert(1)' })).toBeNull();
    expect(blendInviteEvent({ ...raw, expiresAt: 'soon' })).toBeNull();
  });
});

describe('engine: yang digambar = roster ∩ presence', () => {
  const entry = (n: number): RosterEntry => ({ userId: U(n), avatar: DEFAULT_LOADOUT, signatureColor: '#198294' });
  const pos = { x: 6.5, y: 7.5, facing: 's' };

  it('orang di presence tapi belum di roster nggak digambar, pemanggil disuruh ambil roster', () => {
    const w = new LobbyWorld('main', MOCK_SELF, seedOf(MOCK_SELF));
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }, entry(2), entry(3)]);
    const unknown = w.syncPresence(new Map<string, unknown>([[U(2), pos], [U(9), pos]]));
    expect(unknown).toBe(true);
    // 3 di roster tapi nggak hadir, 9 hadir tapi nggak di roster.
    expect(w.visibleMembers().map((m) => m.userId)).toEqual([MOCK_SELF, U(2)]);
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }, entry(2), entry(3), entry(9)]);
    expect(w.visibleMembers().map((m) => m.userId)).toEqual([MOCK_SELF, U(2), U(9)]);
  });

  it('id hadir yang tetap nggak ada di roster cuma bikin ambil roster sekali per GHOST_MS', () => {
    const w = new LobbyWorld('main', MOCK_SELF, seedOf(MOCK_SELF));
    const t0 = 1_000_000;
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }], t0);
    expect(w.syncPresence(new Map<string, unknown>([[U(9), pos]]), t0)).toBe(true);
    // Roster baru tetap tanpa U(9): presence palsu / basi, jangan dicari lagi.
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }], t0 + 2000);
    expect(w.syncPresence(new Map<string, unknown>([[U(9), pos]]), t0 + 3000)).toBe(false);
    expect(w.syncPresence(new Map<string, unknown>([[U(9), pos], [U(8), pos]]), t0 + 4000)).toBe(true);
    expect(w.syncPresence(new Map<string, unknown>([[U(9), pos]]), t0 + 2000 + GHOST_MS + 1)).toBe(true);
    // Begitu server bilang dia emang di sini, langsung digambar.
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }, entry(9)], t0 + 70_000);
    expect(w.visibleMembers().map((m) => m.userId)).toEqual([MOCK_SELF, U(9)]);
  });

  it('broadcast posisi nggak pernah minta roster; orang asing nggak digambar; posisi palsu buat diri sendiri diabaikan', () => {
    const w = new LobbyWorld('main', MOCK_SELF, seedOf(MOCK_SELF));
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }, entry(2)]);
    w.syncPresence(new Map<string, unknown>([[U(2), pos]]));
    const before = { ...w.selfAvatar };
    expect(w.applyMove({ userId: U(5), ...pos })).toBe(false);
    for (let i = 0; i < 200; i++) w.applyMove({ userId: `${U(5).slice(0, -3)}${String(i).padStart(3, '0')}`, ...pos });
    expect(w.visibleMembers()).toHaveLength(2);
    expect(w.applyMove({ userId: U(2), x: 3.5, y: 4.5, facing: 'e' })).toBe(true);
    expect(w.applyMove({ userId: MOCK_SELF, x: 1.5, y: 1.5, facing: 'n' })).toBe(false);
    expect(w.selfAvatar.x).toBe(before.x);
    expect(w.applyMove({ userId: U(5), x: 'a', y: 2 })).toBe(false);
    expect(w.applyMove('<script>')).toBe(false);
  });

  it('emote dari orang yang nggak digambar diabaikan, emote asing ditolak', () => {
    const w = new LobbyWorld('main', MOCK_SELF, seedOf(MOCK_SELF));
    w.setRoster([{ ...entry(1), userId: MOCK_SELF }, entry(2)]);
    w.syncPresence(new Map<string, unknown>([[U(2), pos]]));
    expect(w.applyEmote({ userId: U(7), emote: 'wave' }, 0)).toBeNull();
    expect(w.applyEmote({ userId: U(2), emote: 'dance' }, 0)).toBeNull();
    expect(w.applyEmote({ userId: U(2), emote: 'wave' }, 0)).toEqual({ userId: U(2), emote: 'wave' });
  });

  it('seed titik muncul stabil per orang dan beda antar orang', () => {
    expect(seedOf(U(1))).toBe(seedOf(U(1)));
    expect(seedOf(U(1))).not.toBe(seedOf(U(2)));
  });
});

describe('konstanta = server / aset', () => {
  it('alasan lapor & emote sama persis dengan schema A7', () => {
    expect([...REPORT_REASONS]).toEqual([...SERVER_REASONS]);
    expect([...EMOTES]).toEqual([...SERVER_EMOTES]);
    for (const r of REPORT_REASONS) expect(en.lobby.reportFlow.reasons[r], r).toBeTruthy();
  });

  it('bingkai publik = dekorasi non-premium di katalog, file-nya ada', () => {
    const sql = readFileSync(join(root, 'supabase', 'migrations', '20261209000001_items_seed.sql'), 'utf8');
    const free = [...sql.matchAll(/\('([a-z0-9-]+)', 'item\.[A-Za-z0-9]+', 'decoration', '[a-z]+', '[a-z]+', (true|false)/g)]
      .filter((m) => m[2] === 'false')
      .map((m) => m[1]);
    expect([...PUBLIC_FRAMES].sort()).toEqual(free.sort());
    expect(publicFrame('film-strip')).toEqual({ animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' });
    for (const bad of ['velvet-curtain', '../film-strip', 'film-strip?x', '', null, undefined]) expect(publicFrame(bad)).toBeNull();
  });

  it('kode error Lobi punya pesan en + id (nggak jatuh ke "unavailable")', () => {
    for (const code of ['age_already_set', 'too_young', 'lobby_disabled', 'age_required', 'lobby_closed', 'room_not_found', 'room_full', 'session_expired', 'not_in_lobby', 'muted', 'adults_only', 'chat_closed', 'too_many_requests', 'invalid_target']) {
      expect(KNOWN_ERRORS.has(code), code).toBe(true);
    }
    for (const code of KNOWN_ERRORS) {
      expect((en.error as Record<string, string>)[code], `en ${code}`).toBeTruthy();
      expect((id.error as Record<string, string>)[code], `id ${code}`).toBeTruthy();
    }
  });
});

describe('halaman /lobby', () => {
  it('mati (404) selama LOBBY_ENABLED bukan true, dicek sebelum login & data', () => {
    const src = readFileSync(join(root, 'app', '[locale]', '(app)', 'lobby', 'page.tsx'), 'utf8');
    const gate = src.indexOf('if (!lobbyEnabled()) notFound();');
    expect(gate).toBeGreaterThan(0);
    expect(gate).toBeLessThan(src.indexOf('requireUser('));
    expect(gate).toBeLessThan(src.indexOf('lobbyState('));
  });
});

describe('render Lobi', () => {
  const transport = mockTransport();

  it('pesan = teks biasa (HTML di-escape), bagian yang disaring dikasih keterangan', () => {
    const html = render(
      createElement('ol', null, createElement(MessageItem, { message: { id: 1, from: 'them', body: '<img src=x onerror=alert(1)> hi ***', flagged: true, createdAt: '2026-12-15T19:00:00Z' }, username: 'mara_screens' })),
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; hi ***');
    expect(html).toContain(en.lobby.chat.filtered);
    expect(html).toContain('@mara_screens');
  });

  it('daftar orang nggak bawa username (cuma nama item tampilan)', () => {
    const html = render(createElement(PeopleList, { members: [{ userId: MOCK_SELF, avatar: DEFAULT_LOADOUT, signatureColor: '#ED7524' }, { userId: U(2), avatar: { ...DEFAULT_LOADOUT, hair: 'bob', outfit: 'cardigan' }, signatureColor: '#198294' }], self: MOCK_SELF, selected: null, onOpen: () => {} }));
    expect(html).toContain(en.lobby.people.you);
    expect(html).toContain(`${en.item.bob} · ${en.item.cardigan}`);
  });

  it('ruang rame: tombol masuk tetap ada (server yang buka salinan baru / balikin room_full), kapasitas dari data', () => {
    const rooms = mockLobbyState('full').rooms;
    const html = render(createElement(RoomPicker, { rooms, onEnter: () => {} }));
    expect(html.split('Enter ').length - 1).toBe(4);
    expect(html).toContain(`fits ${rooms[0]!.capacity} people`);
    expect(html).toContain(`${rooms[0]!.online} here now`);
    expect(KNOWN_ERRORS.has('room_full')).toBe(true);
  });

  it.each([
    ['age', en.lobby.age.title, en.lobby.inviteFriend],
    ['closed', en.lobby.closed.title, en.lobby.inviteFriend],
    ['verify', en.lobby.verify.title, en.lobby.inviteFriend],
    ['ok', en.lobby.pickRoom, en.lobby.inviteToBlend],
  ] as const)('gerbang %s punya jalan ke Ajak Blend', (scenario, title, blend) => {
    const html = render(createElement(LobbyView, { initial: mockLobbyState(scenario), self: MOCK_SELF, locale: 'en', turnstileSiteKey: undefined, transport: mockTransport({ scenario }) }));
    const esc = (v: string) => v.replace(/'/g, '&#x27;');
    expect(html).toContain(esc(title));
    expect(html).toContain(esc(blend));
    expect(html).toContain('href="/en/blend/new"');
    if (scenario === 'verify') expect(html).toContain('href="/en/start?next=%2Fen%2Flobby"');
  });

  it('di bawah 18: panel obrolan = kalimat + Ajak Blend, tanpa daftar', () => {
    const inbox = { chats: null, unread: {}, unreadTotal: 0, toasts: [], refresh: async () => {}, dismiss: () => {}, push: () => {}, subscribe: () => () => {}, setOpen: () => {} } as unknown as LobbyInbox;
    const html = render(createElement(ChatPanel, { inbox, transport, adult: false, turnstileSiteKey: undefined, thread: null, onThread: () => {}, onBlocked: () => {} }), 'id');
    expect(html).toContain(id.lobby.chat.minor);
    expect(html).toContain('href="/id/blend/new"');
  });

  const card = (over: Partial<LobbyCardResponse> = {}): Load => ({
    state: 'ok',
    data: {
      card: { userId: U(1), username: 'nightowl_reels', loadout: { pfp: null, decorationId: 'velvet-curtain' }, persona: 'horrorGremlin', top4: [], estimatedMatch: 78, follow: 'none', canChat: true, shelfVisible: false },
      avatar: DEFAULT_LOADOUT,
      chat: { status: 'none', id: null },
      actions: { follow: true, chat: true, invite: true, block: true, report: true },
      next: { inviteToBlend: { method: 'POST', href: `/api/lobby/invite/${U(1)}` } },
      ...over,
    },
  });
  const cardProps = { isSelf: false, viewerAdult: true, transport, turnstileSiteKey: undefined, onInvite: () => {}, onReport: () => {}, onBlock: () => {}, onOpenChat: () => {}, onCard: () => {} };

  it('kartu: Ajak Blend duluan, tombol ikut `actions` dari server', () => {
    const html = render(createElement(CardBody, { ...cardProps, load: card() }));
    const order = [en.lobby.inviteToBlend, en.lobby.follow, en.lobby.requestChat, en.lobby.filmShelf, en.lobby.card.safety].map((s) => html.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain(en.persona.horrorGremlin);
    expect(html).toContain(en.lobby.card.shelfPrivate);
    // Bingkai premium nggak pernah ditampilin di Lobi.
    expect(html).not.toContain('velvet-curtain');
  });

  it('kartu di bawah 18: cuma Ajak Blend (+ keamanan), tanpa ikuti / chat', () => {
    const html = render(createElement(CardBody, { ...cardProps, viewerAdult: false, load: card({ actions: { follow: false, chat: false, invite: true, block: true, report: true } }) }));
    expect(html).toContain(en.lobby.inviteToBlend);
    expect(html).not.toContain(`>${en.lobby.follow}<`);
    expect(html).not.toContain(en.lobby.requestChat);
    expect(html).toContain(en.lobby.card.minorNote);
  });

  it('beda instance (nggak bisa ajak dari kartu): tetap ada link Ajak Blend biasa', () => {
    const html = render(createElement(CardBody, { ...cardProps, load: card({ actions: { follow: true, chat: true, invite: false, block: true, report: true } }) }));
    expect(html).toContain('href="/en/blend/new"');
    expect(html).toContain(en.lobby.inviteFriend);
  });

  it('kartu privat: alasan nggak dibocorin, blokir & lapor tetap ada', () => {
    const html = render(createElement(CardBody, { ...cardProps, load: { state: 'private' } }));
    expect(html).toContain(en.lobby.card.privateBody);
    expect(html).toContain(en.lobby.block);
    expect(html).toContain(en.lobby.report);
  });

  it('nama lawan obrolan dicari dari daftar', () => {
    const item = (cid: string, username: string | null) => ({ id: cid, from: U(1), to: U(2), status: 'accepted' as const, createdAt: '2026-12-15T19:00:00Z', with: { userId: U(1), username, pfp: null }, lastMessageAt: null });
    const list = { incoming: [], outgoing: [item(U(11), 'b')], active: [item(U(10), 'a')] } as unknown as ChatList;
    expect(chatPartner(list, U(10))).toBe('a');
    expect(chatPartner(list, U(11))).toBe('b');
    expect(chatPartner(list, U(12))).toBeNull();
    expect(chatPartner(null, U(10))).toBeNull();
  });
});
