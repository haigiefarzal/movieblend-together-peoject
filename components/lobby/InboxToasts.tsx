'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { buttonClass, Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import type { InboxToast } from './useLobbyInbox';

/**
 * Undangan Blend nggak hilang sendiri (penting); sisanya 9 detik. Waktu berhenti selama kursor di atas toast atau fokus
 * keyboard ada di dalamnya (WCAG 2.2.1), lalu lanjut dari sisa waktunya. Toast yang sama datang lagi = mulai dari 9 detik.
 */
export const AUTO_DISMISS_MS = 9000;

function ToastItem({ toast, onDismiss, onView }: { toast: InboxToast; onDismiss: (key: string) => void; onView: (t: InboxToast) => void }) {
  const t = useTranslations('lobby.toast');
  const { key, kind, seq } = toast;
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const paused = hover || focus;
  const remaining = useRef(AUTO_DISMISS_MS);
  // Dideklarasi sebelum efek timer: pas `seq` naik, sisa waktu direset dulu, baru timer dipasang ulang.
  useEffect(() => {
    remaining.current = AUTO_DISMISS_MS;
  }, [seq]);
  useEffect(() => {
    if (kind === 'invite' || paused) return;
    const started = Date.now();
    const id = setTimeout(() => onDismiss(key), remaining.current);
    return () => {
      clearTimeout(id);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [key, kind, seq, paused, onDismiss]);

  const u = toast.username;
  const text =
    kind === 'invite'
      ? u
        ? t('invite', { username: u })
        : t('inviteAnon')
      : kind === 'chatRequest'
        ? u
          ? t('chatRequest', { username: u })
          : t('chatRequestAnon')
        : kind === 'chatAccepted'
          ? t('chatAccepted')
          : u
            ? t('message', { username: u })
            : t('messageAnon');

  return (
    <li
      // Cuma mouse: di layar sentuh `pointerenter` tanpa `pointerleave` bakal bikin toast nggak pernah hilang.
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false);
      }}
      className={cx(
        'pointer-events-auto flex flex-col gap-2 rounded-card border border-line-strong bg-surface/95 p-3.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.6)] backdrop-blur-sm',
        'motion-safe:animate-[mb-sheet-in_var(--mb-dur-2)_var(--mb-ease-out)]',
        kind === 'invite' && 'border-l-4 border-l-accent-a',
      )}
    >
      <p className="text-sm leading-snug">{text}</p>
      <div className="flex flex-wrap items-center gap-2">
        {kind === 'invite' ? (
          // Path udah divalidasi `invitePath` (cuma /<locale>/invite/<token> di situs ini), jadi aman jadi href.
          <a href={toast.path} className={buttonClass('blend', 'h-11 px-4 text-sm')}>
            {t('inviteOpen')}
          </a>
        ) : (
          <Button variant="secondary" className="h-11 px-4 text-sm" onClick={() => onView(toast)}>
            {t('view')}
          </Button>
        )}
        <Button variant="ghost" className="h-11 px-3 text-sm text-muted" onClick={() => onDismiss(key)}>
          {t('dismiss')}
        </Button>
      </div>
    </li>
  );
}

/** Notifikasi kotak masuk (undangan Blend, chat). Wilayah `role=status`: diumumin pembaca layar tanpa rebut fokus. */
export function InboxToasts({ toasts, onDismiss, onView }: { toasts: InboxToast[]; onDismiss: (key: string) => void; onView: (t: InboxToast) => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 sm:left-auto sm:right-6 sm:bottom-6 sm:w-80"
    >
      <ul className="flex flex-col gap-2">
        {toasts.map((x) => (
          <ToastItem key={x.key} toast={x} onDismiss={onDismiss} onView={onView} />
        ))}
      </ul>
    </div>
  );
}
