'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { TurnstileField } from '@/components/security/TurnstileField';
import { Button } from '@/components/ui/Button';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { CopyButton } from '@/components/ui/CopyButton';
import { FormStatus } from '@/components/ui/Field';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { cx } from '@/components/ui/cx';
import { TURNSTILE_HEADER } from '@/lib/security/turnstile-names';
import type { Motif } from '@/lib/share/templates/sprites';
import type { Relationship } from '@/lib/types';

export const RELATIONSHIPS: { key: Relationship; motif: Motif }[] = [
  { key: 'bestie', motif: 'popcorn' },
  { key: 'partner', motif: 'heart' },
  { key: 'rival', motif: 'bolt' },
  { key: 'family', motif: 'glasses' },
];

/** Pilihan mode hubungan (radio kartu). Dipakai di bikin undangan dan di halaman undangan (yang diundang juga milih). */
export function RelationshipPicker({
  value,
  onChange,
  legend,
  name = 'relationship',
}: {
  value: Relationship;
  onChange: (r: Relationship) => void;
  legend: string;
  name?: string;
}) {
  const t = useTranslations();
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {RELATIONSHIPS.map(({ key, motif }) => (
          <label key={key} className="group relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
              className="peer sr-only"
            />
            <span
              className={cx(
                'flex h-full min-h-20 items-center gap-4 rounded-card border border-line bg-surface px-4 py-3 transition-colors',
                'group-hover:border-line-strong peer-checked:border-text peer-checked:bg-surface-2',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text',
              )}
            >
              <MotifSprite motif={motif} className="w-9 shrink-0" />
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-medium">{t(`relationship.${key}`)}</span>
                <span className="text-xs leading-snug text-muted">{t(`blendNew.${key}Body`)}</span>
              </span>
            </span>
            {value === key && <span aria-hidden className="absolute right-3 top-3 size-2 rounded-[1px] bg-text" />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface Created {
  id: string;
  url: string;
  token: string;
  expiresAt: string;
}

/** /blend/new: pilih mode → Turnstile → POST /api/blends → link sekali pakai + Bagikan / Salin. */
export function InviteCreator({ turnstileSiteKey }: { turnstileSiteKey: string | undefined }) {
  const t = useTranslations();
  const locale = useLocale();
  const format = useFormatter();
  const [relationship, setRelationship] = useState<Relationship>('bestie');
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  // Form diganti panel link (dan sebaliknya): fokus ikut pindah, jangan jatuh ke <body>.
  const [readyRef, focusReady] = useFocusTarget<HTMLHeadingElement>();
  const [formRef, focusForm] = useFocusTarget<HTMLFormElement>('input[type="radio"]:checked');

  function create() {
    setError(null);
    start(async () => {
      const res = await api<Created>('/api/blends', {
        body: { relationship, locale },
        headers: token ? { [TURNSTILE_HEADER]: token } : {},
      });
      setResetKey((k) => k + 1); // token Turnstile cuma sekali pakai
      setToken(null);
      if (!res.ok) return setError(t(errorKey(res.code)));
      focusReady();
      setCreated(res.data);
    });
  }

  if (created) {
    const until = format.dateTime(new Date(created.expiresAt), { dateStyle: 'medium', timeStyle: 'short' });
    return (
      <section className="mb-grain-local relative flex flex-col gap-5 overflow-hidden rounded-frame border border-line-strong bg-surface p-5 sm:p-7" aria-live="polite">
        <div aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
        <div>
          <h2 ref={readyRef} tabIndex={-1} className="font-display text-display-sm">
            {t('blendNew.readyTitle')}
          </h2>
          <p className="mt-2 text-sm text-muted">{t('blendNew.readyBody', { date: until })}</p>
        </div>
        <label className="flex flex-col gap-2">
          <span className="text-xs text-muted">{t('blendNew.linkLabel')}</span>
          <input
            readOnly
            value={created.url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-12 w-full rounded-control border border-line-strong bg-bg px-4 font-mono text-sm text-text focus:border-text focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          {canShare && (
            <Button
              variant="blend"
              onClick={() => {
                navigator.share({ title: t('meta.title'), text: t('blendNew.shareText'), url: created.url }).catch(() => undefined);
              }}
            >
              {t('common.share')}
            </Button>
          )}
          <CopyButton value={created.url} label={t('common.copyLink')} doneLabel={t('common.linkCopied')} variant={canShare ? 'secondary' : 'primary'} />
        </div>
        <p className="text-xs text-muted">{t('blendNew.privacyNote')}</p>
        <button
          type="button"
          onClick={() => {
            focusForm();
            setCreated(null);
          }}
          className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
        >
          {t('blendNew.another')}
        </button>
      </section>
    );
  }

  const waitingForCaptcha = Boolean(turnstileSiteKey) && !token;
  return (
    <form
      ref={formRef}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        create();
      }}
    >
      <RelationshipPicker value={relationship} onChange={setRelationship} legend={t('blendNew.modeLabel')} />
      <TurnstileField siteKey={turnstileSiteKey} action="invite" onToken={setToken} resetKey={resetKey} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="blend" disabled={pending || waitingForCaptcha} chevron={!pending}>
          {pending ? t('blendNew.creating') : t('blendNew.create')}
        </Button>
        {waitingForCaptcha && !pending && <span className="text-sm text-muted">{t('auth.verifying')}</span>}
      </div>
      {error && <FormStatus tone="error">{error}</FormStatus>}
      <p className="text-xs text-muted">{t('blendNew.privacyNote')}</p>
    </form>
  );
}
