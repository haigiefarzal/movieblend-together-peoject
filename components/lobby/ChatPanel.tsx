'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { Button, buttonClass } from '@/components/ui/Button';
import { FormStatus, inputClass } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { Link } from '@/i18n/navigation';
import { mergeMessages } from '@/lib/lobby/client/inbox';
import type { ChatListItem, ChatMessage, LobbyTransport } from '@/lib/lobby/client/types';
import { BlockConfirm, ReportForm } from './CardSheet';
import type { LobbyInbox } from './useLobbyInbox';

const MAX_BODY = 500;

/**
 * Obrolan 1-on-1 Lobi (B7): daftar (permintaan masuk / obrolan aktif / nunggu balasan) → isi obrolan. Cuma dewasa
 * (di bawah 18 = kalimat + jalan ke Ajak Blend). Pesan selalu teks biasa (`whitespace-pre-wrap`, nggak pernah HTML);
 * bagian yang disaring server udah jadi `***` dan dikasih keterangan.
 */
export function ChatPanel({
  inbox,
  transport,
  adult,
  turnstileSiteKey,
  thread,
  visible = true,
  onThread,
  onBlocked,
}: {
  inbox: LobbyInbox;
  transport: LobbyTransport;
  adult: boolean;
  turnstileSiteKey: string | undefined;
  thread: string | null;
  /** Panel lagi kelihatan (sheet HP ketutup = false). Obrolan yang nggak kelihatan nggak dianggap "lagi dibaca". */
  visible?: boolean;
  onThread: (chatId: string | null) => void;
  onBlocked: (rejoin: boolean) => void;
}) {
  const t = useTranslations();
  if (!adult) {
    return (
      <div className="flex flex-col gap-4 p-1">
        <p className="text-sm leading-relaxed text-muted">{t('lobby.chat.minor')}</p>
        <Link href="/blend/new" className={buttonClass('blend', 'self-start')}>
          {t('lobby.inviteFriend')}
        </Link>
      </div>
    );
  }
  const item = thread ? findChat(inbox, thread) : null;
  if (thread) {
    return (
      <ChatThread
        key={thread}
        chatId={thread}
        item={item}
        inbox={inbox}
        transport={transport}
        turnstileSiteKey={turnstileSiteKey}
        visible={visible}
        onBack={() => onThread(null)}
        onBlocked={onBlocked}
      />
    );
  }
  return <ChatList inbox={inbox} transport={transport} onThread={onThread} />;
}

const onVisibility = (fn: () => void) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};
/** Tab browser lagi kelihatan. Server = true (nggak ada efek di server). */
function usePageVisible(): boolean {
  return useSyncExternalStore(onVisibility, () => document.visibilityState !== 'hidden', () => true);
}

function findChat(inbox: LobbyInbox, id: string): ChatListItem | null {
  const c = inbox.chats;
  if (!c) return null;
  return [...c.active, ...c.incoming, ...c.outgoing].find((x) => x.id === id) ?? null;
}

function Initial({ item }: { item: ChatListItem }) {
  const letter = item.with.username?.[0]?.toUpperCase() ?? '?';
  return item.with.pfp ? (
    // eslint-disable-next-line @next/next/no-img-element -- PFP dari bucket kita, udah 512 WebP
    <img src={item.with.pfp.url} alt="" className="size-10 shrink-0 rounded-full object-cover ring-1 ring-line" loading="lazy" decoding="async" />
  ) : (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 font-pixel text-xl leading-none text-muted ring-1 ring-line">
      {letter}
    </span>
  );
}

function ChatList({ inbox, transport, onThread }: { inbox: LobbyInbox; transport: LobbyTransport; onThread: (id: string) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = inbox.chats;

  if (!list) {
    return (
      <div aria-hidden className="flex animate-pulse flex-col gap-3 p-1 motion-reduce:animate-none">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-surface-2" />
            <div className="h-3 flex-1 rounded bg-surface-2" />
          </div>
        ))}
      </div>
    );
  }

  const respond = async (id: string, accept: boolean) => {
    if (busy) return;
    setBusy(id);
    setError(null);
    const r = await transport.respond(id, accept);
    setBusy(null);
    if (!r.ok) return setError(t(errorKey(r.code)));
    await inbox.refresh();
    if (accept) onThread(id);
  };

  const name = (c: ChatListItem) => (c.with.username ? `@${c.with.username}` : t('lobby.chat.themAnon'));
  const empty = !list.incoming.length && !list.active.length && !list.outgoing.length;

  return (
    <div className="flex flex-col gap-6 p-1">
      {empty && <p className="text-sm leading-relaxed text-muted">{t('lobby.chat.empty')}</p>}
      {error && <FormStatus tone="error">{error}</FormStatus>}

      {list.incoming.length > 0 && (
        <section aria-labelledby="chat-incoming" className="flex flex-col gap-2">
          <h3 id="chat-incoming" className="text-sm font-medium">
            {t('lobby.chat.incoming')}
          </h3>
          <ul className="flex flex-col gap-2">
            {list.incoming.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 rounded-control border border-line bg-surface-2/60 p-3">
                <div className="flex items-center gap-3">
                  <Initial item={c} />
                  <p className="min-w-0 truncate text-sm font-medium">{name(c)}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="primary" aria-disabled={busy !== null || undefined} onClick={() => respond(c.id, true)}>
                    {t('lobby.chat.accept')}
                  </Button>
                  <Button variant="ghost" aria-disabled={busy !== null || undefined} onClick={() => respond(c.id, false)}>
                    {t('lobby.chat.decline')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {list.active.length > 0 && (
        <section aria-labelledby="chat-active" className="flex flex-col gap-1">
          <h3 id="chat-active" className="mb-1 text-sm font-medium">
            {t('lobby.chat.active')}
          </h3>
          <ul className="flex flex-col gap-1">
            {list.active.map((c) => {
              const n = inbox.unread[c.id] ?? 0;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onThread(c.id)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-control px-2 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-text"
                  >
                    <Initial item={c} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{name(c)}</span>
                      {c.lastMessageAt && (
                        <span className="block text-xs text-muted">{format.relativeTime(new Date(c.lastMessageAt), new Date())}</span>
                      )}
                    </span>
                    {n > 0 && (
                      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-text px-1.5 font-pixel text-base leading-none text-bg">
                        <span aria-hidden>{n}</span>
                        <span className="sr-only">{t('lobby.dock.unread', { count: n })}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {list.outgoing.length > 0 && (
        <section aria-labelledby="chat-outgoing" className="flex flex-col gap-2">
          <h3 id="chat-outgoing" className="text-sm font-medium">
            {t('lobby.chat.outgoing')}
          </h3>
          <ul className="flex flex-col gap-2">
            {list.outgoing.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-2 py-1">
                <Initial item={c} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{name(c)}</span>
                  <span className="block text-xs text-muted">{t('lobby.chat.pendingOut', { time: format.relativeTime(new Date(c.createdAt), new Date()) })}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ChatThread({
  chatId,
  item,
  inbox,
  transport,
  turnstileSiteKey,
  visible,
  onBack,
  onBlocked,
}: {
  chatId: string;
  item: ChatListItem | null;
  inbox: LobbyInbox;
  transport: LobbyTransport;
  turnstileSiteKey: string | undefined;
  visible: boolean;
  onBack: () => void;
  onBlocked: (rejoin: boolean) => void;
}) {
  const t = useTranslations();
  const composerId = useId();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'thread' | 'report' | 'block'>('thread');
  const scroller = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const stick = useRef(true);
  const [titleRef, requestTitle] = useFocusTarget<HTMLHeadingElement>();
  const { setOpen, subscribe } = inbox;
  const username = item?.with.username ?? null;
  const otherId = item?.with.userId ?? null;

  // "Lagi dibaca" cuma selama obrolan ini beneran kelihatan: sheet HP ditutup atau tab browser disembunyiin = pesan baru
  // balik jadi hitungan belum dibaca + toast. Kelihatan lagi = hitungan obrolan ini dihapus.
  const pageVisible = usePageVisible();
  const reading = visible && pageVisible;
  useEffect(() => {
    if (!reading) return;
    setOpen(chatId);
    return () => setOpen(null);
  }, [chatId, reading, setOpen]);

  useEffect(() => {
    let alive = true;
    // Pendengar dipasang SEBELUM riwayat diambil; pesan yang nyampe selama fetch ditahan lalu digabung (bukan dibuang).
    let loaded = false;
    const early: ChatMessage[] = [];
    const off = subscribe(chatId, (m) => {
      if (!loaded) early.push(m);
      else setMessages((all) => mergeMessages(all ?? [], [m]));
    });
    void transport.messages(chatId).then((r) => {
      if (!alive) return;
      loaded = true;
      if (r.ok) {
        setMessages(mergeMessages(r.data.messages, early));
        setHasMore(r.data.hasMore);
      } else {
        setMessages(mergeMessages([], early));
        setError(t(errorKey(r.code)));
      }
    });
    return () => {
      alive = false;
      off();
    };
  }, [chatId, transport, subscribe, t]);

  // Pesan baru: nempel ke bawah kalau lagi di bawah. Pesan lama dimuat: posisi baca dijaga.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (anchor.current) {
      el.scrollTop = el.scrollHeight - anchor.current.height + anchor.current.top;
      anchor.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const loadOlder = async () => {
    const first = messages?.[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    const r = await transport.messages(chatId, first.id);
    setLoadingOlder(false);
    if (!r.ok) return setError(t(errorKey(r.code)));
    const el = scroller.current;
    if (el) anchor.current = { height: el.scrollHeight, top: el.scrollTop };
    setMessages((all) => mergeMessages(all ?? [], r.data.messages));
    setHasMore(r.data.hasMore);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending || body.length > MAX_BODY) return;
    setSending(true);
    setError(null);
    const r = await transport.send(chatId, body);
    setSending(false);
    if (!r.ok) return setError(t(errorKey(r.code)));
    stick.current = true;
    setDraft('');
    setMessages((all) => (all && !all.some((x) => x.id === r.data.message.id) ? [...all, r.data.message] : all));
  };

  // Pilihan pesan buat dilaporin: 5 terakhir dari dia, paling baru dulu.
  const reportable = (messages ?? []).filter((m) => m.from === 'them').slice(-5).reverse();

  if (view !== 'thread' && otherId) {
    const back = () => {
      requestTitle();
      setView('thread');
    };
    return (
      <div className="flex flex-col gap-4 p-1">
        <h3 className="font-display text-xl">
          {view === 'report' ? (username ? t('lobby.reportFlow.title', { username }) : t('lobby.reportFlow.titleAnon')) : t('lobby.block')}
        </h3>
        {view === 'report' ? (
          <ReportForm
            transport={transport}
            userId={otherId}
            turnstileSiteKey={turnstileSiteKey}
            context="chat"
            messages={reportable}
            onBack={back}
            onBlock={() => setView('block')}
          />
        ) : (
          <BlockConfirm transport={transport} userId={otherId} username={username} onBack={back} onBlocked={onBlocked} />
        )}
      </div>
    );
  }

  const over = draft.length > MAX_BODY;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={onBack} aria-label={t('lobby.chat.back')} className="-ml-2 size-11 shrink-0 px-0">
          <svg aria-hidden viewBox="0 0 12 12" className="size-4">
            <path d="M7 1h2v2H7zM5 3h2v2H5zM3 5h2v2H3zM5 7h2v2H5zM7 9h2v2H7z" fill="currentColor" />
          </svg>
        </Button>
        <h3 ref={titleRef} tabIndex={-1} className="min-w-0 flex-1 truncate text-base font-semibold outline-none">
          {username ? `@${username}` : t('lobby.chat.withAnon')}
        </h3>
        {otherId && (
          <Button variant="ghost" className="shrink-0 text-muted" onClick={() => setView('report')}>
            {t('lobby.report')}
          </Button>
        )}
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={username ? t('lobby.chat.with', { username }) : t('lobby.chat.withAnon')}
        tabIndex={0}
        className="min-h-48 flex-1 overflow-y-auto overscroll-contain rounded-control border border-line bg-ink/40 p-3 outline-none focus-visible:ring-2 focus-visible:ring-text"
      >
        {hasMore && (
          <div className="mb-3 flex justify-center">
            <Button variant="ghost" aria-disabled={loadingOlder || undefined} onClick={loadOlder} className="text-sm">
              {t('lobby.chat.loadOlder')}
            </Button>
          </div>
        )}
        {messages === null ? (
          <div aria-hidden className="flex animate-pulse flex-col gap-2 motion-reduce:animate-none">
            <div className="h-9 w-2/3 rounded-2xl bg-surface-2" />
            <div className="ml-auto h-9 w-1/2 rounded-2xl bg-surface-2" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{t('lobby.chat.noMessages')}</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {messages.map((m) => (
              <MessageItem key={m.id} message={m} username={username} />
            ))}
          </ol>
        )}
      </div>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor={composerId} className="sr-only">
          {t('lobby.chat.placeholder')}
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id={composerId}
            value={draft}
            rows={2}
            maxLength={MAX_BODY + 50}
            placeholder={t('lobby.chat.placeholder')}
            aria-invalid={over || undefined}
            aria-describedby={`${composerId}-count`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            className={cx(inputClass, 'h-auto min-h-12 flex-1 resize-none py-3 leading-snug')}
          />
          <Button type="submit" variant="primary" aria-disabled={sending || !draft.trim() || over || undefined} className="shrink-0">
            {t('lobby.chat.send')}
          </Button>
        </div>
        <p id={`${composerId}-count`} className={cx('text-right font-mono text-xs', over ? 'font-semibold text-text' : 'text-muted')} aria-live={over ? 'polite' : 'off'}>
          {t('lobby.chat.counter', { count: draft.length })}
        </p>
        {error && <FormStatus tone="error">{error}</FormStatus>}
      </form>
    </div>
  );
}

/** Satu pesan. Isi selalu teks biasa (React nge-escape), bagian yang disaring server udah `***` + keterangan. */
export function MessageItem({ message: m, username }: { message: ChatMessage; username: string | null }) {
  const t = useTranslations();
  const format = useFormatter();
  const mine = m.from === 'me';
  return (
    <li className={cx('flex max-w-[85%] flex-col gap-0.5', mine ? 'items-end self-end' : 'items-start self-start')}>
      <p
        className={cx(
          'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug',
          mine ? 'rounded-br-md bg-text text-bg' : 'rounded-bl-md border border-line bg-surface-2 text-text',
        )}
      >
        <span className="sr-only">{mine ? t('lobby.chat.you') : username ? t('lobby.chat.them', { username }) : t('lobby.chat.themAnon')}: </span>
        {m.body}
      </p>
      <span className="px-1 text-[11px] text-muted">
        <time dateTime={m.createdAt}>{format.dateTime(new Date(m.createdAt), { hour: 'numeric', minute: '2-digit' })}</time>
        {m.flagged && <span className="block">{t('lobby.chat.filtered')}</span>}
      </span>
    </li>
  );
}
