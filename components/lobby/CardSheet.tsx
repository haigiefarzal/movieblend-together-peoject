'use client';

import { useFormatter, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { RelationshipPicker } from '@/components/blend/InviteCreator';
import { AvatarWithDecoration } from '@/components/identity/AvatarWithDecoration';
import { TurnstileField } from '@/components/security/TurnstileField';
import { Button, buttonClass } from '@/components/ui/Button';
import { ChipRadio } from '@/components/ui/Chip';
import { CopyButton } from '@/components/ui/CopyButton';
import { Field, FormStatus, inputClass } from '@/components/ui/Field';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Sheet } from '@/components/ui/Sheet';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { Link } from '@/i18n/navigation';
import { publicFrame } from '@/lib/lobby/client/frames';
import { REPORT_REASONS, type ChatMessage, type LobbyCardResponse, type LobbyTransport, type ReportReason } from '@/lib/lobby/client/types';
import { motifFor } from '@/lib/share/templates/sprites';
import { letterboxdUrl } from '@/lib/recs/together';
import type { Relationship } from '@/lib/types';

type View = 'card' | 'invite' | 'report' | 'block';
export type Load = { state: 'loading' } | { state: 'ok'; data: LobbyCardResponse } | { state: 'private' } | { state: 'error'; code: string };

const POSTER = 'https://image.tmdb.org/t/p/w185';
const PERSONAS = new Set(['a24Devotee', 'ghibliGuardian', 'horrorGremlin', 'eclectic']);

/**
 * Kartu orang di Lobi (B7). Urutan tombol (rencana B7): **Ajak Blend** (paling gede) → Ikuti → Ajak ngobrol → Lihat profil
 * + Rak Film → Keamanan (blokir / lapor). Tombol cuma muncul kalau `actions.*` dari server bilang boleh, jadi aturan umur,
 * mute, dan satu-instance tetap di server. 404 = kartu privat (alasan nggak dibocorin), blokir & lapor tetap ada.
 * Satu `<dialog>` dengan beberapa tampilan (kartu / ajak / lapor / blokir), biar nggak ada dialog bertumpuk.
 */
export function CardSheet({
  transport,
  userId,
  signatureColor,
  self,
  viewerAdult,
  locale,
  turnstileSiteKey,
  onClose,
  onOpenChat,
  onBlocked,
}: {
  transport: LobbyTransport;
  userId: string | null;
  /** Warna selera dari roster (kartu API nggak bawa warna). */
  signatureColor?: string | null;
  self: string;
  viewerAdult: boolean;
  locale: string;
  turnstileSiteKey: string | undefined;
  onClose: () => void;
  onOpenChat: (chatId: string) => void;
  onBlocked: (rejoin: boolean) => void;
}) {
  const t = useTranslations();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [view, setView] = useState<View>('card');
  const [shown, setShown] = useState<string | null>(null);
  /** Orang yang kartunya lagi dibuka sekarang: respons follow/chat yang telat dari kartu sebelumnya dibuang. */
  const current = useRef(userId);
  useEffect(() => {
    current.current = userId;
  }, [userId]);

  // Buka orang baru = reset ke tampilan kartu + ambil kartunya.
  if (userId !== shown) {
    setShown(userId);
    setView('card');
    setLoad({ state: 'loading' });
  }

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void transport.card(userId).then((r) => {
      if (!alive) return;
      if (r.ok) setLoad({ state: 'ok', data: r.data });
      else if (r.status === 404) setLoad({ state: 'private' });
      else setLoad({ state: 'error', code: r.code });
    });
    return () => {
      alive = false;
    };
  }, [transport, userId]);

  const data = load.state === 'ok' ? load.data : null;
  const isSelf = userId === self;
  const name = data?.card.username ?? null;
  const title =
    view === 'invite' && name
      ? t('lobby.invite.title', { username: name })
      : view === 'report'
        ? name
          ? t('lobby.reportFlow.title', { username: name })
          : t('lobby.reportFlow.titleAnon')
        : view === 'block'
          ? t('lobby.block')
          : load.state === 'private'
            ? t('lobby.card.privateTitle')
            : name
              ? `@${name}`
              : t('lobby.title');

  return (
    <Sheet open={userId !== null} onClose={onClose} title={title} description={isSelf && data ? t('lobby.card.you') : undefined}>
      {userId && (
        // key = orang: ganti orang = form undangan/lapor/blokir mulai dari kosong, nggak bawa isian orang sebelumnya.
        <div key={userId} className="flex flex-col gap-5 pb-2">
          {view === 'card' && (
            <CardBody
              load={load}
              signatureColor={signatureColor}
              isSelf={isSelf}
              viewerAdult={viewerAdult}
              transport={transport}
              turnstileSiteKey={turnstileSiteKey}
              onInvite={() => setView('invite')}
              onReport={() => setView('report')}
              onBlock={() => setView('block')}
              onOpenChat={onOpenChat}
              onCard={(next) => {
                if (next.card.userId === current.current) setLoad({ state: 'ok', data: next });
              }}
            />
          )}
          {view === 'invite' && data && (
            <InviteForm transport={transport} card={data} locale={locale} turnstileSiteKey={turnstileSiteKey} onBack={() => setView('card')} />
          )}
          {view === 'report' && (
            <ReportForm
              transport={transport}
              userId={userId}
              turnstileSiteKey={turnstileSiteKey}
              onBack={() => setView('card')}
              onBlock={() => setView('block')}
            />
          )}
          {view === 'block' && <BlockConfirm transport={transport} userId={userId} username={name} onBack={() => setView('card')} onBlocked={onBlocked} />}
        </div>
      )}
    </Sheet>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations('common');
  return (
    <Button variant="ghost" chevron="left" onClick={onClick} className="-ml-3 self-start">
      {t('back')}
    </Button>
  );
}

export function CardBody({
  load,
  signatureColor,
  isSelf,
  viewerAdult,
  transport,
  turnstileSiteKey,
  onInvite,
  onReport,
  onBlock,
  onOpenChat,
  onCard,
}: {
  load: Load;
  signatureColor?: string | null;
  isSelf: boolean;
  viewerAdult: boolean;
  transport: LobbyTransport;
  turnstileSiteKey: string | undefined;
  onInvite: () => void;
  onReport: () => void;
  onBlock: () => void;
  onOpenChat: (chatId: string) => void;
  onCard: (next: LobbyCardResponse) => void;
}) {
  const t = useTranslations();
  const [busy, setBusy] = useState<'follow' | 'chat' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  if (load.state === 'loading') {
    return (
      <div aria-hidden className="flex animate-pulse items-center gap-4 motion-reduce:animate-none">
        <div className="size-20 rounded-full bg-surface-2" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-4 w-1/2 rounded bg-surface-2" />
          <div className="h-3 w-1/3 rounded bg-surface-2" />
        </div>
      </div>
    );
  }
  if (load.state !== 'ok') {
    return (
      <>
        <p className="text-sm leading-relaxed text-muted">{load.state === 'private' ? t('lobby.card.privateBody') : t('lobby.card.loadFailed')}</p>
        {load.state === 'private' && <Safety onReport={onReport} onBlock={onBlock} />}
      </>
    );
  }

  const { card, avatar, actions, chat } = load.data;
  const persona = PERSONAS.has(card.persona) ? t(`persona.${card.persona}`) : null;
  const waitingCaptcha = Boolean(turnstileSiteKey) && !captcha;

  const doFollow = async () => {
    if (busy) return;
    setBusy('follow');
    setError(null);
    const r = await transport.follow(card.userId, card.follow === 'none');
    setBusy(null);
    if (r.ok) onCard({ ...load.data, card: { ...card, follow: r.data.follow } });
    else setError(t(errorKey(r.code)));
  };

  const doChat = async () => {
    if (busy) return;
    setError(null);
    if (chat.status === 'accepted' && chat.id) return onOpenChat(chat.id);
    if (chat.status === 'pending_in' && chat.id) {
      setBusy('chat');
      const r = await transport.respond(chat.id, true);
      setBusy(null);
      if (!r.ok) return setError(t(errorKey(r.code)));
      onCard({ ...load.data, chat: { status: 'accepted', id: chat.id } });
      return onOpenChat(chat.id);
    }
    if (waitingCaptcha) return;
    setBusy('chat');
    const r = await transport.requestChat(card.userId, captcha);
    setBusy(null);
    setResetKey((k) => k + 1);
    if (!r.ok) return setError(t(errorKey(r.code)));
    onCard({ ...load.data, chat: { status: r.data.status === 'accepted' ? 'accepted' : 'pending_out', id: r.data.id } });
    if (r.data.status === 'accepted') onOpenChat(r.data.id);
  };

  const chatLabel =
    chat.status === 'accepted'
      ? t('lobby.card.chatOpen')
      : chat.status === 'pending_in'
        ? t('lobby.card.chatAccept')
        : chat.status === 'pending_out'
          ? t('lobby.card.chatPending')
          : t('lobby.requestChat');
  const showChat = !isSelf && (actions.chat || chat.status === 'accepted' || chat.status === 'pending_out');

  return (
    <>
      <div className="flex items-center gap-4">
        <AvatarWithDecoration
          pfpUrl={card.loadout.pfp?.url ?? null}
          look={avatar}
          signatureColor={signatureColor}
          frame={publicFrame(card.loadout.decorationId)}
          className="w-24"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          {persona && (
            <div className="flex items-center gap-2">
              <MotifSprite motif={motifFor({ personas: [card.persona] })} className="w-7 shrink-0" />
              <p className="flex flex-col">
                <span className="text-xs text-muted">{t('lobby.card.persona')}</span>
                <span className="text-base font-semibold leading-tight text-ivory">{persona}</span>
              </p>
            </div>
          )}
          {typeof card.estimatedMatch === 'number' && (
            <p className="text-sm">
              <span className="font-medium">{t('lobby.estimatedMatch', { percent: Math.round(card.estimatedMatch) })}</span>
              <span className="block text-xs text-muted">{t('lobby.card.matchNote')}</span>
            </p>
          )}
        </div>
      </div>

      {isSelf ? (
        <div className="flex flex-col gap-2.5">
          <Link href="/blend/new" className={buttonClass('blend', 'w-full')}>
            {t('lobby.inviteFriend')}
          </Link>
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/wardrobe" className={buttonClass('secondary')}>
              {t('lobby.card.changeLook')}
            </Link>
            <Link href={`/u/${card.username}`} className={buttonClass('secondary')}>
              {t('lobby.card.yourProfile')}
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {actions.invite ? (
            <Button variant="blend" chevron className="h-12 w-full text-base" onClick={onInvite}>
              {t('lobby.inviteToBlend')}
            </Button>
          ) : (
            <Link href="/blend/new" className={buttonClass('blend', 'h-12 w-full text-base')}>
              {t('lobby.inviteFriend')}
            </Link>
          )}
          {(actions.follow || showChat) && (
            <div className="grid grid-cols-2 gap-2.5">
              {actions.follow && (
                <Button variant="secondary" aria-pressed={card.follow !== 'none'} aria-disabled={busy !== null || undefined} onClick={doFollow}>
                  {card.follow === 'mutual' ? t('lobby.mutuals') : card.follow === 'following' ? t('lobby.card.following') : t('lobby.follow')}
                </Button>
              )}
              {showChat && (
                <Button
                  variant="secondary"
                  aria-disabled={busy !== null || chat.status === 'pending_out' || (chat.status === 'none' && waitingCaptcha) || undefined}
                  onClick={doChat}
                  className={actions.follow ? undefined : 'col-span-2'}
                >
                  {chatLabel}
                </Button>
              )}
            </div>
          )}
          {showChat && chat.status === 'none' && <TurnstileField siteKey={turnstileSiteKey} action="chat" onToken={setCaptcha} resetKey={resetKey} />}
          {!viewerAdult && <p className="text-xs text-muted">{t('lobby.card.minorNote')}</p>}
          {chat.status === 'declined' && <p className="text-xs text-muted">{t('lobby.card.chatDeclined')}</p>}
          {error && <FormStatus tone="error">{error}</FormStatus>}
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium">{t('lobby.filmShelf')}</h3>
          <Link href={`/u/${card.username}`} className="inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:text-text hover:underline">
            {t('lobby.viewProfile')}
          </Link>
        </div>
        {card.shelfVisible && card.top4.length > 0 ? (
          <ul className="grid grid-cols-4 gap-2">
            {card.top4.map((f) => (
              <li key={f.tmdbId}>
                <a href={letterboxdUrl(f.tmdbId)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-[6px] ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text">
                  {f.posterPath ? (
                    <Image src={`${POSTER}${f.posterPath}`} alt={`${f.letterboxdTitle ?? f.title} (${f.year})`} width={185} height={278} unoptimized className="aspect-[2/3] w-full object-cover" />
                  ) : (
                    <span className="grid aspect-[2/3] place-items-center bg-surface-2 p-1 text-center text-[10px] leading-tight text-muted">{f.letterboxdTitle ?? f.title}</span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t('lobby.card.shelfPrivate')}</p>
        )}
      </div>

      {!isSelf && <Safety onReport={onReport} onBlock={onBlock} />}
    </>
  );
}

function Safety({ onReport, onBlock }: { onReport: () => void; onBlock: () => void }) {
  const t = useTranslations('lobby');
  return (
    <details className="group border-t border-line pt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
        {t('card.safety')}
        <svg aria-hidden viewBox="0 0 12 12" className="size-3 transition-transform group-open:rotate-180 motion-reduce:transition-none">
          <path d="M1 3h2v2H1zM3 5h2v2H3zM5 7h2v2H5zM7 5h2v2H7zM9 3h2v2H9z" fill="currentColor" />
        </svg>
      </summary>
      <div className="grid grid-cols-2 gap-2.5 pb-1 pt-2">
        <Button variant="danger" onClick={onBlock}>
          {t('block')}
        </Button>
        <Button variant="danger" onClick={onReport}>
          {t('report')}
        </Button>
      </div>
    </details>
  );
}

function InviteForm({
  transport,
  card,
  locale,
  turnstileSiteKey,
  onBack,
}: {
  transport: LobbyTransport;
  card: LobbyCardResponse;
  locale: string;
  turnstileSiteKey: string | undefined;
  onBack: () => void;
}) {
  const t = useTranslations();
  const [relationship, setRelationship] = useState<Relationship>('bestie');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ url: string; delivered: boolean } | null>(null);
  const [doneRef, requestDone] = useFocusTarget<HTMLParagraphElement>();
  const username = card.card.username;
  const waiting = Boolean(turnstileSiteKey) && !captcha;

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <p ref={doneRef} tabIndex={-1} role="status" className="text-base leading-relaxed outline-none">
          {sent.delivered ? t('lobby.invite.sent', { username }) : t('lobby.invite.sentOffline', { username })}
        </p>
        <CopyButton value={sent.url} label={t('lobby.invite.link')} />
        <BackButton onClick={onBack} />
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || waiting) return;
        setBusy(true);
        setError(null);
        const r = await transport.invite(card.card.userId, { relationship, locale }, captcha);
        setBusy(false);
        setResetKey((k) => k + 1);
        if (!r.ok) return setError(t(errorKey(r.code)));
        requestDone();
        setSent({ url: r.data.url, delivered: r.data.delivered });
      }}
    >
      <p className="text-sm leading-relaxed text-muted">{t('lobby.invite.lede')}</p>
      <RelationshipPicker value={relationship} onChange={setRelationship} legend={t('blendNew.modeLabel')} name="lobby-relationship" />
      <TurnstileField siteKey={turnstileSiteKey} action="invite" onToken={setCaptcha} resetKey={resetKey} />
      {error && <FormStatus tone="error">{error}</FormStatus>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="blend" chevron aria-disabled={busy || waiting || undefined}>
          {t('lobby.invite.send')}
        </Button>
        <BackButton onClick={onBack} />
      </div>
    </form>
  );
}

function ReportForm({
  transport,
  userId,
  turnstileSiteKey,
  onBack,
  onBlock,
  context = 'lobby',
  messages,
}: {
  transport: LobbyTransport;
  userId: string;
  turnstileSiteKey: string | undefined;
  onBack: () => void;
  onBlock: () => void;
  context?: 'lobby' | 'chat';
  /** Lapor dari obrolan: pesan terakhir dari orang itu (paling baru dulu, maks 5). Pelapor milih satu, atau "nggak ada". */
  messages?: readonly ChatMessage[];
}) {
  const t = useTranslations();
  const format = useFormatter();
  const noteId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [messageId, setMessageId] = useState<number | null>(messages?.[0]?.id ?? null);
  const [note, setNote] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [doneRef, requestDone] = useFocusTarget<HTMLParagraphElement>();
  const waiting = Boolean(turnstileSiteKey) && !captcha;

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <p ref={doneRef} tabIndex={-1} role="status" className="text-base leading-relaxed outline-none">
          {t('lobby.reportFlow.done')}
        </p>
        <p className="text-sm text-muted">{t('lobby.reportFlow.offerBlock')}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={onBlock}>
            {t('lobby.block')}
          </Button>
          <BackButton onClick={onBack} />
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!reason || busy || waiting) return;
        setBusy(true);
        setError(null);
        const r = await transport.report({ userId, context, reason, messageId: messageId ?? undefined, note: note.trim() || undefined }, captcha);
        setBusy(false);
        setResetKey((k) => k + 1);
        if (!r.ok) return setError(t(errorKey(r.code)));
        requestDone();
        setDone(true);
      }}
    >
      <p className="text-sm leading-relaxed text-muted">{t('lobby.reportFlow.lede')}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t('lobby.reportFlow.reasonLabel')}</legend>
        {REPORT_REASONS.map((r) => (
          <ChipRadio key={r} name={`report-${userId}`} value={r} checked={reason === r} onChange={() => setReason(r)} className="w-full [&>span]:justify-start">
            {t(`lobby.reportFlow.reasons.${r}`)}
          </ChipRadio>
        ))}
      </fieldset>
      {messages && messages.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{t('lobby.reportFlow.messageLabel')}</legend>
          {[...messages.map((m) => ({ id: m.id as number | null, m })), { id: null, m: null }].map(({ id, m }) => (
            <label
              key={id ?? 'none'}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-line px-3 py-2.5 transition-colors hover:border-line-strong has-[:checked]:border-text has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text"
            >
              <input
                type="radio"
                name={`report-message-${userId}`}
                checked={messageId === id}
                onChange={() => setMessageId(id)}
                className="mt-0.5 size-4 shrink-0 accent-text"
              />
              {m ? (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="line-clamp-2 whitespace-pre-wrap break-words text-sm">{m.body}</span>
                  <span className="text-xs text-muted">{format.dateTime(new Date(m.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </span>
              ) : (
                <span className="text-sm">{t('lobby.reportFlow.messageNone')}</span>
              )}
            </label>
          ))}
        </fieldset>
      )}
      <Field id={noteId} label={t('lobby.reportFlow.noteLabel')}>
        <textarea id={noteId} value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-auto py-3`} />
      </Field>
      <TurnstileField siteKey={turnstileSiteKey} action="report" onToken={setCaptcha} resetKey={resetKey} />
      {error && <FormStatus tone="error">{error}</FormStatus>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" aria-disabled={!reason || busy || waiting || undefined}>
          {t('lobby.reportFlow.submit')}
        </Button>
        <BackButton onClick={onBack} />
      </div>
    </form>
  );
}

export { ReportForm, BlockConfirm };

function BlockConfirm({
  transport,
  userId,
  username,
  onBack,
  onBlocked,
}: {
  transport: LobbyTransport;
  userId: string;
  username: string | null;
  onBack: () => void;
  onBlocked: (rejoin: boolean) => void;
}) {
  const t = useTranslations();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base leading-relaxed">{username ? t('lobby.blockFlow.confirm', { username }) : t('lobby.blockFlow.confirmAnon')}</p>
      {error && <FormStatus tone="error">{error}</FormStatus>}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="danger"
          aria-disabled={busy || undefined}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError(null);
            const r = await transport.block(userId);
            setBusy(false);
            if (!r.ok) return setError(t(errorKey(r.code)));
            onBlocked(r.data.rejoin);
          }}
        >
          {t('lobby.blockFlow.yes')}
        </Button>
        <BackButton onClick={onBack} />
      </div>
    </div>
  );
}
