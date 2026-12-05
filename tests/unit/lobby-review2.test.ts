import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import { AgeForm } from '@/components/lobby/AgeForm';
import { ReportForm } from '@/components/lobby/CardSheet';
import { AUTO_DISMISS_MS } from '@/components/lobby/InboxToasts';
import { rosterFailure } from '@/components/lobby/useLobbyRoom';
import { PrivacyForm } from '@/components/settings/PrivacyForm';
import { MINOR_PRIVACY } from '@/app/[locale]/_lib/profile-options';
import { channelQueue, realtimeTopic, type ChannelHost } from '@/lib/lobby/client/channels';
import { mergeMessages } from '@/lib/lobby/client/inbox';
import { mockTransport } from '@/lib/lobby/client/mock';
import type { ChatMessage } from '@/lib/lobby/client/types';

/** Perbaikan review B7 bagian 2 (Orang B tiruan/haigie, 5 Des). */

vi.mock('@/i18n/navigation', async () => {
  const react = await import('react');
  function Link({ href, children, ...rest }: { href: string; children?: React.ReactNode } & Record<string, unknown>) {
    return react.createElement('a', { href, ...rest }, children);
  }
  return { Link, useRouter: () => ({ refresh() {} }) };
});
vi.mock('@/app/[locale]/_lib/profile-actions', () => ({ savePrivacy: async () => null }));

const root = join(__dirname, '..', '..');
const src = (f: string) => readFileSync(join(root, f), 'utf8');
const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
const render = (el: ReactElement, locale: 'en' | 'id' = 'en') =>
  renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));

/** Tiruan realtime-js: `channel()` balikin yang lama kalau topic ada, buang = filter per TOPIC (bukan objek). */
class FakeHost implements ChannelHost<{ topic: string; n: number }, object> {
  list: { topic: string; n: number }[] = [];
  created = 0;
  log: string[] = [];
  getChannels() {
    return this.list;
  }
  channel(topic: string) {
    const full = realtimeTopic(topic);
    const old = this.list.find((c) => c.topic === full);
    if (old) {
      this.log.push(`reuse:${old.n}`);
      return old;
    }
    const ch = { topic: full, n: ++this.created };
    this.list.push(ch);
    this.log.push(`new:${ch.n}`);
    return ch;
  }
  async removeChannel(ch: { topic: string; n: number }) {
    await new Promise((r) => setTimeout(r, 5));
    this.list = this.list.filter((c) => c.topic !== ch.topic);
    this.log.push(`remove:${ch.n}`);
    return 'ok';
  }
}

describe('channel Realtime diantriin', () => {
  it('sambung ulang cepat: channel lama dibongkar dulu, nggak pernah dipakai ulang', async () => {
    const host = new FakeHost();
    const q = channelQueue(host);
    const a = await q.open('lobby:r1', {}, () => {});
    // Tutup lama + buka baru dipanggil barengan (kayak cleanup effect lalu effect baru).
    const closing = q.close(a);
    const b = await q.open('lobby:r1', {}, () => {});
    await closing;
    expect(b).not.toBe(a);
    expect(host.log).toEqual(['new:1', 'remove:1', 'new:2']);
    expect(host.list).toEqual([b]);
  });

  it('tutup telat dari sambungan lama nggak ngebuang channel baru bertopic sama', async () => {
    const host = new FakeHost();
    const q = channelQueue(host);
    const a = await q.open('user:u1', {}, () => {});
    const b = await q.open('user:u1', {}, () => {});
    await q.close(a);
    expect(host.list).toEqual([b]);
    expect(host.log).toEqual(['new:1', 'remove:1', 'new:2']);
  });

  it('StrictMode (buka, tutup, buka tanpa nunggu): satu channel hidup, handler dipasang sekali per channel', async () => {
    const host = new FakeHost();
    const q = channelQueue(host);
    const setups: number[] = [];
    const first = q.open('lobby:r1', {}, (c) => setups.push(c.n));
    void first.then((c) => q.close(c));
    const second = await q.open('lobby:r1', {}, (c) => setups.push(c.n));
    await new Promise((r) => setTimeout(r, 30));
    expect(host.list).toEqual([second]);
    expect(new Set(setups).size).toBe(setups.length);
    expect(host.log.filter((l) => l.startsWith('reuse'))).toEqual([]);
  });

  it('http.ts lewat antrian buat ruang, sys, dan kotak masuk (bukan client.channel langsung)', () => {
    const http = src('lib/lobby/client/http.ts');
    expect(http).not.toMatch(/client\.channel\(/);
    expect(http).not.toMatch(/removeChannel/);
    expect(http.match(/q\.open\(/g)).toHaveLength(3);
  });
});

describe('roster/heartbeat gagal', () => {
  it('keluar ruang (session_expired / not_in_lobby) = masuk lagi, maks 3x berturut-turut lalu nyerah', () => {
    for (const code of ['session_expired', 'not_in_lobby']) {
      expect(rosterFailure(code, 0)).toBe('rejoin');
      expect(rosterFailure(code, 2)).toBe('rejoin');
      expect(rosterFailure(code, 3)).toBe('fail');
    }
  });
  it('error lain (jaringan, 429) = coba lagi nanti, termasuk roster pertama', () => {
    expect(rosterFailure('rate_limited', 0)).toBe('retry');
    expect(rosterFailure('network', 9)).toBe('retry');
    const hook = src('components/lobby/useLobbyRoom.ts');
    expect(hook).toMatch(/rosterGap = Math\.min\(rosterGap \* 2, ROSTER_MAX_MS\);\s*refreshRoster\(\);/);
  });
});

const msg = (id: number, at: string, from: 'me' | 'them' = 'them'): ChatMessage => ({ id, from, body: `m${id}`, flagged: false, createdAt: at });

describe('pesan chat', () => {
  it('pesan yang nyampe sebelum riwayat selesai diambil digabung, nggak dobel, urut waktu', () => {
    const history = [msg(1, '2026-12-05T10:00:00Z'), msg(2, '2026-12-05T10:01:00Z')];
    const early = [msg(3, '2026-12-05T10:02:00Z'), msg(2, '2026-12-05T10:01:00Z')];
    expect(mergeMessages(history, early).map((m) => m.id)).toEqual([1, 2, 3]);
    // Muat yang lebih lama: masuk di depan.
    expect(mergeMessages(history, [msg(0, '2026-12-05T09:00:00Z')]).map((m) => m.id)).toEqual([0, 1, 2]);
    expect(mergeMessages([], [])).toEqual([]);
  });

  it('ChatThread pasang pendengar sebelum fetch, dan cuma "lagi dibaca" pas kelihatan', () => {
    const panel = src('components/lobby/ChatPanel.tsx');
    expect(panel.indexOf('subscribe(chatId')).toBeLessThan(panel.indexOf('transport.messages(chatId).then'));
    expect(panel).toMatch(/if \(!reading\) return;\s*setOpen\(chatId\)/);
    expect(src('components/lobby/LobbyRoom.tsx')).toMatch(/visible=\{desktop \|\| panel\.sheet\}/);
  });
});

describe('kartu, layar, mute, toast', () => {
  it('kartu ganti orang = isi direset, respons telat dari kartu lama dibuang', () => {
    const card = src('components/lobby/CardSheet.tsx');
    expect(card).toMatch(/<div key=\{userId\}/);
    expect(card).toMatch(/next\.card\.userId === current\.current/);
  });
  it('desktop = breakpoint lg Tailwind (64rem), bukan px', () => {
    expect(src('components/lobby/LobbyRoom.tsx')).toContain("useMediaQuery('(min-width: 64rem)')");
  });
  it('mute selesai sendiri pas mutedUntil lewat', () => {
    expect(src('components/lobby/LobbyRoom.tsx')).toContain('const muted = useActiveUntil(mutedUntil);');
  });
  it('toast: key sama dikirim ulang = timer mulai lagi; berhenti pas hover mouse / fokus', () => {
    expect(AUTO_DISMISS_MS).toBe(9000);
    const toasts = src('components/lobby/InboxToasts.tsx');
    expect(toasts).toMatch(/\[key, kind, seq, paused, onDismiss\]/);
    expect(toasts).toContain("e.pointerType === 'mouse'");
    expect(src('components/lobby/useLobbyInbox.ts')).toContain('seq: ++seq.current');
  });
});

describe('kalimat umur netral', () => {
  it('form tahun lahir nggak ngasih tahu akibat umur sebelum diisi', () => {
    for (const [locale, m] of [['en', en], ['id', id]] as const) {
      const html = render(createElement(AgeForm, { idPrefix: 't', submit: async () => ({ ok: true as const, status: 200, data: { isAdult: true } }), onDone: () => {} }), locale);
      expect(html).toContain(m.lobby.age.help);
      expect(html).not.toMatch(/18/);
      expect(m.settings.ageBody).not.toMatch(/18/);
      expect(m.lobby.age.doneMinor).toMatch(/18/);
    }
    expect((en.lobby.age as Record<string, string>).minorNote).toBeUndefined();
    expect(src('components/lobby/LobbyView.tsx')).toContain("res.isAdult ? t('lobby.age.done') : t('lobby.age.doneMinor')");
  });

  it('privasi: belum isi umur vs udah dikonfirmasi di bawah 18 = kalimat beda', () => {
    const unset = render(createElement(PrivacyForm, { initial: MINOR_PRIVACY, isAdult: false, ageConfirmed: false }));
    const minor = render(createElement(PrivacyForm, { initial: MINOR_PRIVACY, isAdult: false, ageConfirmed: true }));
    const adult = render(createElement(PrivacyForm, { initial: MINOR_PRIVACY, isAdult: true, ageConfirmed: true }));
    const esc = (s: string) => s.replace(/'/g, '&#x27;');
    expect(unset).toContain(esc(en.settings.privacyAgeUnset));
    expect(unset).not.toContain(esc(en.settings.privacyMinor));
    expect(minor).toContain(esc(en.settings.privacyMinor));
    expect(adult).not.toContain(esc(en.settings.privacyMinor));
    expect(adult).not.toContain(esc(en.settings.privacyAgeUnset));
  });
});

describe('lapor dari chat', () => {
  it('pilih pesan: 5 terakhir dari dia (paling baru dulu, kepilih) + "nggak ada"', () => {
    const messages = [msg(9, '2026-12-05T10:09:00Z'), msg(7, '2026-12-05T10:07:00Z')];
    const html = render(
      createElement(ReportForm, { transport: mockTransport(), userId: 'u2', turnstileSiteKey: undefined, onBack: () => {}, onBlock: () => {}, context: 'chat', messages }),
    );
    expect(html).toContain(en.lobby.reportFlow.messageLabel);
    expect(html).toContain(en.lobby.reportFlow.messageNone);
    expect(html.match(/name="report-message-u2"/g)).toHaveLength(3);
    // Yang kepilih duluan = pesan paling baru.
    expect(html).toMatch(/name="report-message-u2" checked=""\/><span[^>]*><span[^>]*>m9</);
    const panel = src('components/lobby/ChatPanel.tsx');
    expect(panel).toContain(".filter((m) => m.from === 'them').slice(-5).reverse()");
  });

  it('lapor dari kartu (bukan chat) = tanpa pilihan pesan', () => {
    const html = render(createElement(ReportForm, { transport: mockTransport(), userId: 'u2', turnstileSiteKey: undefined, onBack: () => {}, onBlock: () => {} }));
    expect(html).not.toContain(en.lobby.reportFlow.messageLabel);
  });
});
