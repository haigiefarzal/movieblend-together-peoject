'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { useReducedMotion } from '@/components/character/useReducedMotion';
import { DEFAULT_SIGNATURE, safeHex6 } from '@/components/character/pixel/palette';
import { Button, buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Sheet } from '@/components/ui/Sheet';
import { Link } from '@/i18n/navigation';
import type { LobbyWorld } from '@/lib/lobby/client/engine';
import type { Emote } from '@/lib/lobby/client/presence';
import type { LobbyRoom as Room, LobbyTransport } from '@/lib/lobby/client/types';
import { CardSheet } from './CardSheet';
import { ChatPanel } from './ChatPanel';
import { EmoteBar, emoteLabelKey } from './EmoteBar';
import { LobbyStage } from './LobbyStage';
import { PeopleList } from './PeopleList';
import { themeOf } from './RoomPicker';
import { useActiveUntil } from './useActiveUntil';
import { useLobbyRoom, type RoomStatus } from './useLobbyRoom';
import type { LobbyInbox } from './useLobbyInbox';
import { useMediaQuery } from './useMediaQuery';

export type PanelTab = 'people' | 'chats';

export interface PanelState {
  tab: PanelTab;
  thread: string | null;
  /** Sheet panel di HP (desktop: panel samping selalu kebuka). */
  sheet: boolean;
}

/** Re-render tiap anggota yang kelihatan berubah (bukan tiap frame gerak). */
function useMembers(world: LobbyWorld | null) {
  const subscribe = useCallback((fn: () => void) => (world ? world.subscribe(fn) : () => {}), [world]);
  const version = useSyncExternalStore(
    subscribe,
    () => world?.membersVersion ?? -1,
    () => -1,
  );
  // `version` dipakai biar daftar dihitung ulang tiap berubah.
  return { members: world && version >= 0 ? world.visibleMembers() : [], version };
}

const STATUS_DOT: Record<RoomStatus, string> = {
  joining: 'bg-subtle',
  connecting: 'bg-subtle motion-safe:animate-pulse',
  connected: 'bg-[#3FB27F]',
  reconnecting: 'bg-accent-a motion-safe:animate-pulse',
};

/**
 * Satu ruang Lobi (B7): bar ruang → panggung isometrik → emote → dock (Orang di sini / Obrolan / Ajak Blend). Desktop:
 * panel samping (tab Orang / Obrolan + kartu Ajak Blend). Kartu orang = `CardSheet`. Ajak Blend selalu kelihatan
 * (CLAUDE.md: fitur sampingan wajib punya jalan balik ke Blend).
 */
export function LobbyRoom({
  transport,
  self,
  room,
  adult,
  mutedUntil,
  locale,
  turnstileSiteKey,
  inbox,
  panel,
  onPanel,
  initialSelected = null,
  onSwitch,
  onLeave,
  onFail,
}: {
  transport: LobbyTransport;
  self: string;
  room: Room;
  adult: boolean;
  mutedUntil: string | null;
  locale: string;
  turnstileSiteKey: string | undefined;
  inbox: LobbyInbox;
  panel: PanelState;
  onPanel: (next: Partial<PanelState>) => void;
  /** Fixture: kartu orang ini langsung kebuka. */
  initialSelected?: string | null;
  onSwitch: () => void;
  onLeave: () => void;
  onFail: (code: string) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const reduced = useReducedMotion() === true;
  const desktop = useMediaQuery('(min-width: 64rem)');
  const { world, status, sendMove, track, emote, rejoin } = useLobbyRoom({ transport, self, roomId: room.id, onFail });
  const { members } = useMembers(world);
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [announce, setAnnounce] = useState('');
  const theme = themeOf(room.id);
  const roomName = t(`lobby.rooms.${theme}`);
  // Server cuma ngirim `mutedUntil` selama mute masih jalan. Pas waktunya lewat, banner hilang + emote nyala lagi tanpa
  // reload (server tetap ngecek sendiri tiap request).
  const muted = useActiveUntil(mutedUntil);
  const me = members.find((m) => m.userId === self);
  const accent = safeHex6(me?.signatureColor, DEFAULT_SIGNATURE);
  const others = Math.max(0, members.length - 1);

  const doEmote = async (e: Emote) => {
    const label = t(`lobby.${emoteLabelKey(e)}`);
    if (muted) return setAnnounce(t('lobby.muted', { time: format.dateTime(new Date(mutedUntil!), { hour: 'numeric', minute: '2-digit' }) }));
    const r = await emote(e);
    setAnnounce(r.ok ? t('lobby.emotes.sent', { emote: label }) : t(errorKey(r.code)));
  };

  const openCard = (userId: string) => {
    setSelected(userId);
    if (!desktop) onPanel({ sheet: false });
  };

  const onBlocked = (again: boolean) => {
    setSelected(null);
    onPanel({ thread: null });
    setAnnounce(t('lobby.blockFlow.done'));
    void inbox.refresh();
    if (again) rejoin();
  };

  const selectedColor = selected ? members.find((m) => m.userId === selected)?.signatureColor : null;

  const peoplePanel = (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">{t('lobby.people.count', { count: members.length })}</p>
      <PeopleList members={members} self={self} selected={selected} onOpen={openCard} />
      {others === 0 && world && (
        <div className="flex flex-col gap-3 rounded-control border border-dashed border-line p-3">
          <p className="text-sm leading-relaxed text-muted">{t('lobby.people.alone')}</p>
          <Link href="/blend/new" className={buttonClass('blend', 'self-start')}>
            {t('lobby.inviteFriend')}
          </Link>
        </div>
      )}
    </div>
  );

  const chatPanel = (
    <ChatPanel
      inbox={inbox}
      transport={transport}
      adult={adult}
      turnstileSiteKey={turnstileSiteKey}
      thread={panel.thread}
      visible={desktop || panel.sheet}
      onThread={(thread) => onPanel({ thread })}
      onBlocked={onBlocked}
    />
  );

  const unread = inbox.unreadTotal;

  return (
    <section aria-labelledby="lobby-room-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <h2 id="lobby-room-title" tabIndex={-1} className="truncate outline-none font-display text-display-sm leading-none">
            {roomName}
          </h2>
          <p className="flex shrink-0 items-center gap-2 rounded-full border border-line px-2.5 py-1 text-xs text-muted" aria-live="polite">
            <span aria-hidden className={cx('size-2 rounded-full', STATUS_DOT[status])} />
            {t(`lobby.status.${status}`)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" onClick={onSwitch}>
            {t('lobby.switchRoom')}
          </Button>
          <Button variant="ghost" className="text-muted" onClick={onLeave}>
            {t('lobby.leave')}
          </Button>
        </div>
      </div>

      {muted && (
        <p role="status" className="rounded-control border border-line bg-surface-2/60 px-4 py-3 text-sm leading-relaxed">
          {t('lobby.muted', { time: format.dateTime(new Date(mutedUntil!), { dateStyle: 'medium', timeStyle: 'short' }) })}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="relative overflow-hidden rounded-card border border-line bg-ink">
            {world ? (
              <LobbyStage
                world={world}
                reduced={reduced}
                selected={selected}
                label={t('lobby.stageLabel', { room: roomName })}
                help={t('lobby.stageHelp')}
                onTapAvatar={openCard}
                onWalk={sendMove}
                onArrive={track}
                className="h-[min(62dvh,600px)] min-h-72 w-full"
              />
            ) : (
              <div className="grid h-[min(62dvh,600px)] min-h-72 place-items-center">
                <p className="flex items-center gap-3 text-sm text-muted" role="status">
                  <span aria-hidden className="size-2 rounded-full bg-subtle motion-safe:animate-pulse" />
                  {t('lobby.status.joining')}
                </p>
              </div>
            )}
            {status === 'reconnecting' && (
              <p className="absolute inset-x-0 top-3 mx-auto w-fit rounded-full border border-line-strong bg-surface/90 px-3 py-1 text-xs backdrop-blur-sm">
                {t('lobby.status.reconnecting')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <EmoteBar accent={accent} disabled={!world || muted} onEmote={doEmote} />
            <p className="sr-only" role="status">
              {announce}
            </p>
          </div>

          {/* Dock HP: Orang di sini · Obrolan · Ajak Blend */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            <Button variant="secondary" onClick={() => onPanel({ tab: 'people', sheet: true })} className="px-3">
              <span>{t('lobby.dock.people')}</span>
              <span aria-hidden className="font-pixel text-lg leading-none text-muted">
                {members.length}
              </span>
            </Button>
            <Button variant="secondary" onClick={() => onPanel({ tab: 'chats', sheet: true })} className="px-3">
              <span>{t('lobby.dock.chats')}</span>
              {unread > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-text px-1.5 font-pixel text-base leading-none text-bg">
                  <span aria-hidden>{unread}</span>
                  <span className="sr-only">{t('lobby.dock.unread', { count: unread })}</span>
                </span>
              )}
            </Button>
            <Link href="/blend/new" className={buttonClass('blend', 'col-span-2')}>
              {t('lobby.inviteToBlend')}
            </Link>
          </div>
        </div>

        {desktop && (
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
            <div className="flex flex-col rounded-card border border-line bg-surface">
              <div role="tablist" aria-label={t('lobby.title')} className="grid grid-cols-2 border-b border-line p-1.5">
                {(['people', 'chats'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    id={`lobby-tab-${tab}`}
                    aria-selected={panel.tab === tab}
                    aria-controls={`lobby-panel-${tab}`}
                    onClick={() => onPanel({ tab })}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                        const next = tab === 'people' ? 'chats' : 'people';
                        onPanel({ tab: next });
                        document.getElementById(`lobby-tab-${next}`)?.focus();
                      }
                    }}
                    tabIndex={panel.tab === tab ? 0 : -1}
                    className={cx(
                      'flex min-h-11 items-center justify-center gap-2 rounded-control text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-text',
                      panel.tab === tab ? 'bg-surface-2 font-medium text-text' : 'text-muted hover:text-text',
                    )}
                  >
                    {tab === 'people' ? t('lobby.dock.people') : t('lobby.dock.chats')}
                    {tab === 'people' ? (
                      <span aria-hidden className="font-pixel text-lg leading-none text-muted">
                        {members.length}
                      </span>
                    ) : (
                      unread > 0 && (
                        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-text px-1 font-pixel text-sm leading-none text-bg">
                          <span aria-hidden>{unread}</span>
                          <span className="sr-only">{t('lobby.dock.unread', { count: unread })}</span>
                        </span>
                      )
                    )}
                  </button>
                ))}
              </div>
              <div
                role="tabpanel"
                id={`lobby-panel-${panel.tab}`}
                aria-labelledby={`lobby-tab-${panel.tab}`}
                className="flex max-h-[min(60dvh,560px)] min-h-72 flex-col overflow-y-auto p-3"
              >
                {panel.tab === 'people' ? peoplePanel : chatPanel}
              </div>
            </div>
            <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
              <div aria-hidden className="mb-stripes h-1 w-16 rounded-full" />
              <p className="font-display text-xl leading-tight">{t('lobby.inviteFriend')}</p>
              <p className="text-sm leading-relaxed text-muted">{t('lobby.inviteFriendLede')}</p>
              <Link href="/blend/new" className={buttonClass('blend', 'self-start')}>
                {t('lobby.inviteToBlend')}
              </Link>
            </div>
          </aside>
        )}
      </div>

      {!desktop && (
        <Sheet open={panel.sheet} onClose={() => onPanel({ sheet: false })} title={panel.tab === 'people' ? t('lobby.people.title') : t('lobby.chat.title')}>
          <div className={cx('flex flex-col pb-2', panel.tab === 'chats' && panel.thread && 'h-[64dvh]')}>{panel.tab === 'people' ? peoplePanel : chatPanel}</div>
        </Sheet>
      )}

      <CardSheet
        transport={transport}
        userId={selected}
        signatureColor={selectedColor}
        self={self}
        viewerAdult={adult}
        locale={locale}
        turnstileSiteKey={turnstileSiteKey}
        onClose={() => setSelected(null)}
        onOpenChat={(chatId) => {
          setSelected(null);
          void inbox.refresh();
          onPanel({ tab: 'chats', thread: chatId, sheet: !desktop });
        }}
        onBlocked={onBlocked}
      />
    </section>
  );
}
