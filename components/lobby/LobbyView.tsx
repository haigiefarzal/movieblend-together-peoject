'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { buttonClass, Button } from '@/components/ui/Button';
import { FormStatus } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Link } from '@/i18n/navigation';
import { httpTransport } from '@/lib/lobby/client/http';
import type { LobbyState, LobbyTransport } from '@/lib/lobby/client/types';
import { AgeForm } from './AgeForm';
import { ChatPanel } from './ChatPanel';
import { InboxToasts } from './InboxToasts';
import { LobbyRoom, type PanelState } from './LobbyRoom';
import { RoomPicker, themeOf } from './RoomPicker';
import { useLobbyInbox, type InboxToast } from './useLobbyInbox';

export interface LobbyDemo {
  /** Fixture: langsung di ruang ini. */
  room?: string;
  /** Fixture: kartu orang ini langsung kebuka. */
  card?: string;
  panel?: Partial<PanelState>;
}

function Gate({ title, children, blend = true }: { title: string; children: ReactNode; blend?: boolean }) {
  const t = useTranslations('lobby');
  return (
    <section aria-labelledby="lobby-gate" className="flex max-w-xl flex-col gap-5 rounded-card border border-line bg-surface p-5 sm:p-7">
      <div aria-hidden className="mb-stripes h-1 w-16 rounded-full" />
      <h2 id="lobby-gate" tabIndex={-1} className="font-display text-display-sm outline-none">
        {title}
      </h2>
      {children}
      {blend && (
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <p className="text-sm leading-relaxed text-muted">{t('inviteFriendLede')}</p>
          <Link href="/blend/new" className={buttonClass('blend', 'self-start')}>
            {t('inviteFriend')}
          </Link>
        </div>
      )}
    </section>
  );
}

/**
 * Halaman Lobi (B7, Orang B tiruan/haigie). Gerbang dari `GET /api/lobby`: tahun lahir → (tutup kalau < 13) → verifikasi
 * Letterboxd → pilih ruang → ruang. Kotak masuk (undangan Blend, chat) nyambung begitu boleh masuk. Tiap keadaan punya
 * jalan ke Ajak Blend.
 */
export function LobbyView({
  initial,
  self,
  locale,
  turnstileSiteKey,
  transport: given,
  demo,
}: {
  initial: LobbyState;
  self: string;
  locale: string;
  turnstileSiteKey: string | undefined;
  transport?: LobbyTransport;
  demo?: LobbyDemo;
}) {
  const t = useTranslations();
  const transport = useMemo(() => given ?? httpTransport(), [given]);
  const [state, setState] = useState<LobbyState>(initial);
  const [room, setRoom] = useState<string | null>(demo?.room ?? initial.session?.roomId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [panel, setPanel] = useState<PanelState>({ tab: 'people', thread: null, sheet: false, ...demo?.panel });
  const eligible = state.eligibility === 'ok';
  const inbox = useLobbyInbox({ transport, self, enabled: eligible, adult: state.isAdult });
  const prevRoom = useRef(room);

  const reload = useCallback(async () => {
    const r = await transport.state();
    if (r.ok) setState(r.data);
    return r;
  }, [transport]);

  // Fokus pindah ke judul baru pas masuk / keluar ruang (bukan pas halaman pertama kebuka).
  useEffect(() => {
    if (prevRoom.current === room) return;
    prevRoom.current = room;
    const id = room ? 'lobby-room-title' : 'lobby-rooms';
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }, [room]);

  const onPanel = useCallback((next: Partial<PanelState>) => setPanel((p) => ({ ...p, ...next })), []);

  const enter = (roomId: string) => {
    setError(null);
    setRoom(roomId);
    setAnnounce(t('lobby.entered', { room: t(`lobby.rooms.${themeOf(roomId)}`) }));
  };

  const backToPicker = async (code?: string) => {
    setRoom(null);
    onPanel({ sheet: false, thread: null });
    if (code) setError(t(errorKey(code)));
    await reload();
  };

  const onFail = (code: string) => {
    if (code === 'age_required' || code === 'lobby_closed' || code === 'needs_verification') {
      setRoom(null);
      void reload();
      return;
    }
    void backToPicker(code);
  };

  const onView = (toast: InboxToast) => {
    if (toast.kind === 'invite') return;
    inbox.dismiss(toast.key);
    onPanel({ tab: 'chats', thread: toast.kind === 'chatRequest' ? null : toast.chatId, sheet: true });
  };

  const current = room ? (state.rooms.find((r) => r.id === room) ?? { id: room, kind: 'main' as const, genreId: null, capacity: 0, online: 0 }) : null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-prose flex-col gap-2">
          <h1 className={room ? 'sr-only' : 'font-display text-display-md leading-none'}>{t('lobby.title')}</h1>
          {!room && <p className="text-base leading-relaxed text-muted">{t('lobby.lede')}</p>}
        </div>
        {eligible && !room && (
          <div className="flex items-center gap-2">
            {state.isAdult && (
              <Button variant="secondary" onClick={() => onPanel({ tab: 'chats', sheet: true })}>
                <span>{t('lobby.dock.chats')}</span>
                {inbox.unreadTotal > 0 && (
                  <span className="grid h-6 min-w-6 place-items-center rounded-full bg-text px-1.5 font-pixel text-base leading-none text-bg">
                    <span aria-hidden>{inbox.unreadTotal}</span>
                    <span className="sr-only">{t('lobby.dock.unread', { count: inbox.unreadTotal })}</span>
                  </span>
                )}
              </Button>
            )}
            <Link href="/blend/new" className={buttonClass('blend')}>
              {t('lobby.inviteToBlend')}
            </Link>
          </div>
        )}
      </header>

      {state.eligibility === 'age_required' && (
        <Gate title={t('lobby.age.title')}>
          <p className="text-sm leading-relaxed text-muted">{t('lobby.age.lede')}</p>
          <AgeForm
            submit={(year) => transport.confirmAge(year)}
            onDone={(res) => {
              if ('closed' in res) {
                setState((s) => ({ ...s, eligibility: 'lobby_closed' }));
                return;
              }
              // Akibat umur baru dijelasin SETELAH diisi (bukan sebelumnya), biar nggak jadi petunjuk buat ngisi tahun palsu.
              setAnnounce(res.isAdult ? t('lobby.age.done') : t('lobby.age.doneMinor'));
              void reload();
            }}
            idPrefix="lobby-age"
          />
        </Gate>
      )}

      {state.eligibility === 'lobby_closed' && (
        <Gate title={t('lobby.closed.title')} blend={false}>
          <p className="text-sm leading-relaxed text-muted">{t('lobby.closed.body')}</p>
          <Link href="/blend/new" className={buttonClass('blend', 'self-start')}>
            {t('lobby.inviteFriend')}
          </Link>
        </Gate>
      )}

      {state.eligibility === 'needs_verification' && (
        <Gate title={t('lobby.verify.title')}>
          <p className="text-sm leading-relaxed text-muted">{t('lobby.verify.body')}</p>
          <Link href={{ pathname: '/start', query: { next: `/${locale}/lobby` } }} className={buttonClass('primary', 'self-start')}>
            {t('lobby.verify.cta')}
          </Link>
        </Gate>
      )}

      {eligible && error && <FormStatus tone="error">{error}</FormStatus>}

      {eligible && !current && <RoomPicker rooms={state.rooms} onEnter={enter} />}

      {eligible && current && (
        <LobbyRoom
          transport={transport}
          self={self}
          room={current}
          adult={state.isAdult}
          mutedUntil={state.mutedUntil}
          locale={locale}
          turnstileSiteKey={turnstileSiteKey}
          inbox={inbox}
          panel={panel}
          onPanel={onPanel}
          initialSelected={demo?.card ?? null}
          onSwitch={() => void backToPicker()}
          onLeave={async () => {
            await transport.leave();
            await backToPicker();
          }}
          onFail={onFail}
        />
      )}

      {/* Obrolan dari layar pilih ruang (di dalam ruang, panelnya ada di LobbyRoom). */}
      {eligible && !current && (
        <Sheet open={panel.sheet} onClose={() => onPanel({ sheet: false })} title={t('lobby.chat.title')}>
          <div className={panel.thread ? 'flex h-[64dvh] flex-col pb-2' : 'pb-2'}>
            <ChatPanel
              inbox={inbox}
              transport={transport}
              adult={state.isAdult}
              turnstileSiteKey={turnstileSiteKey}
              thread={panel.thread}
              onThread={(thread) => onPanel({ thread })}
              onBlocked={() => {
                onPanel({ thread: null });
                void inbox.refresh();
              }}
            />
          </div>
        </Sheet>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
      <InboxToasts toasts={inbox.toasts} onDismiss={inbox.dismiss} onView={onView} />
    </div>
  );
}
