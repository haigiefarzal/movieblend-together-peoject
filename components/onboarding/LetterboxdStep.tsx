'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { Field, FormStatus, inputClass } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import { useRouter } from '@/i18n/navigation';
import { CopyButton } from '@/components/ui/CopyButton';

type Phase =
  | { kind: 'username' }
  | { kind: 'code'; username: string; code: string; expiresAt: string }
  | { kind: 'verified'; username: string; code?: string; imported?: number | null };

type Note = { tone: 'muted' | 'error'; text: string } | null;

interface ClaimResponse {
  username: string;
  code: string;
  expiresAt: string;
}
interface VerifyResponse {
  username: string;
  verified: boolean;
  imported: { saved: number } | null;
}

const LIST_NEW = 'https://letterboxd.com/list/new/';

/**
 * Langkah 2 onboarding: buktiin username Letterboxd lewat list berjudul kode MB-XXXX (A: /api/me/letterboxd/*),
 * lalu RSS publiknya langsung diimpor server. Habis verifikasi, bisa refresh RSS kapan aja.
 */
export function LetterboxdStep({
  initial,
  onVerified,
  onSkip,
}: {
  initial: Phase;
  onVerified?: () => void;
  onSkip?: () => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  const id = useId();
  const [phase, setPhase] = useState<Phase>(initial);
  const [username, setUsername] = useState(initial.kind === 'username' ? '' : initial.username);
  const [note, setNote] = useState<Note>(null);
  const [pending, start] = useTransition();

  // Tiap fase ngeganti seluruh isi langkah (tombol yang difokus hilang): fokus pindah ke isi baru.
  const [codeRef, focusCode] = useFocusTarget<HTMLDivElement>();
  const [doneRef, focusDone] = useFocusTarget<HTMLParagraphElement>();
  const [nameRef, focusName] = useFocusTarget<HTMLInputElement>();
  const fail = (code: string) => setNote({ tone: 'error', text: t(errorKey(code)) });

  function claim() {
    const name = username.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?letterboxd\.com\//i, '').replace(/\/.*$/, '');
    setNote(null);
    start(async () => {
      const res = await api<ClaimResponse>('/api/me/letterboxd/claim', { body: { username: name } });
      if (!res.ok) return fail(res.code);
      focusCode();
      setPhase({ kind: 'code', ...res.data });
    });
  }

  function verify(current: Extract<Phase, { kind: 'code' }>) {
    setNote({ tone: 'muted', text: t('start.lbChecking') });
    start(async () => {
      const res = await api<VerifyResponse>('/api/me/letterboxd/verify', { method: 'POST' });
      if (res.ok) {
        setNote(null);
        focusDone();
        setPhase({ kind: 'verified', username: res.data.username, code: current.code, imported: res.data.imported?.saved ?? null });
        router.refresh();
        onVerified?.();
        return;
      }
      if (res.code === 'code_not_found') {
        const left = (res.body as { attemptsLeft?: number } | undefined)?.attemptsLeft ?? 0;
        return setNote({ tone: 'error', text: t('start.lbNotFound', { code: current.code, count: left }) });
      }
      if (res.code === 'claim_expired' || res.code === 'no_claim' || res.code === 'too_many_attempts') {
        focusName();
        setPhase({ kind: 'username' });
      }
      fail(res.code);
    });
  }

  function refresh() {
    setNote(null);
    start(async () => {
      const res = await api<{ saved: number }>('/api/import/rss', { method: 'POST' });
      if (!res.ok) return fail(res.code);
      setNote({ tone: 'muted', text: t('start.lbRefreshed', { count: res.data.saved }) });
      router.refresh();
    });
  }

  if (phase.kind === 'verified') {
    return (
      <div className="flex flex-col gap-4">
        <p ref={doneRef} tabIndex={-1} className="text-base">
          {t.rich('start.lbConnected', { username: phase.username, b: (c) => <strong className="font-medium">{c}</strong> })}
        </p>
        {phase.imported != null && <p className="text-sm text-muted">{t('start.lbImported', { count: phase.imported })}</p>}
        {phase.code && <p className="text-sm text-muted">{t('start.lbDeleteList', { code: phase.code })}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="secondary" onClick={refresh} disabled={pending}>
            {pending ? t('common.loading') : t('start.lbRefresh')}
          </Button>
          {note && <FormStatus tone={note.tone}>{note.text}</FormStatus>}
        </div>
      </div>
    );
  }

  if (phase.kind === 'code') {
    const until = format.dateTime(new Date(phase.expiresAt), { timeStyle: 'short' });
    return (
      <div className="flex flex-col gap-5">
        <div className="mb-grain-local relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-glass border border-line-strong bg-surface-2 px-5 py-4">
          <div aria-hidden className="mb-blend-bg absolute inset-y-0 left-0 w-1" />
          <div ref={codeRef} tabIndex={-1}>
            <p className="text-xs text-muted">{t('start.lbCodeTitle')}</p>
            <p className="mt-1 font-mono text-3xl tracking-[0.08em] sm:text-4xl" aria-live="polite">
              {phase.code}
            </p>
            <p className="mt-1 text-xs text-muted">{t('start.lbCodeValid', { time: until })}</p>
          </div>
          <CopyButton value={phase.code} label={t('start.lbCopy')} />
        </div>

        <ol className="flex flex-col gap-3 text-sm">
          {[
            <>
              {t('start.lbStep1')}{' '}
              <a href={LIST_NEW} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:decoration-text">
                {t('start.lbStep1Link')}
                <span className="sr-only"> {t('common.opensNewTab')}</span>
              </a>
            </>,
            t.rich('start.lbStep2', { code: phase.code, b: (c) => <strong>{c}</strong> }),
            t('start.lbStep3'),
          ].map((body, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden className="font-pixel text-lg leading-5 text-muted">
                {i + 1}
              </span>
              <span className="leading-relaxed">{body}</span>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button onClick={() => verify(phase)} disabled={pending} chevron={!pending}>
            {pending ? t('start.lbChecking') : t('start.lbCheck')}
          </Button>
          <button
            type="button"
            onClick={() => {
              setNote(null);
              focusName();
              setPhase({ kind: 'username' });
            }}
            className="min-h-11 text-sm text-muted underline-offset-4 hover:text-text hover:underline"
          >
            {t('start.lbOtherName')}
          </button>
        </div>
        {note && <FormStatus tone={note.tone}>{note.text}</FormStatus>}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        claim();
      }}
    >
      <p className="max-w-prose text-sm leading-relaxed text-muted">{t('start.lbBody')}</p>
      <Field id={`${id}-u`} label={t('start.lbUsername')} help={t('start.lbUsernameHelp')}>
        <div className={cx(inputClass, 'flex items-center gap-1 px-0 focus-within:border-text')}>
          <span aria-hidden className="pl-4 font-mono text-sm text-subtle">
            letterboxd.com/
          </span>
          <input
            ref={nameRef}
            id={`${id}-u`}
            name="username"
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={80}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            aria-describedby={`${id}-u-help`}
            aria-invalid={note?.tone === 'error' || undefined}
            className="h-full min-w-0 flex-1 bg-transparent pr-4 font-mono text-base text-text outline-none"
          />
        </div>
      </Field>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button type="submit" disabled={pending || !username.trim()} chevron={!pending}>
          {pending ? t('common.loading') : t('start.lbGetCode')}
        </Button>
        {onSkip && (
          <button type="button" onClick={onSkip} className="min-h-11 text-sm text-muted underline-offset-4 hover:text-text hover:underline">
            {t('start.lbSkip')}
          </button>
        )}
      </div>
      {note && <FormStatus tone={note.tone}>{note.text}</FormStatus>}
    </form>
  );
}
