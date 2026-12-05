'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { sendMagicLink, type MagicLinkState } from './actions';

// Form minimal dari Orang A. Tampilan final = Orang B.
export function LoginForm({ locale }: { locale: string }) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<MagicLinkState, FormData>(sendMagicLink, { status: 'idle' });

  if (state.status === 'sent') return <p role="status">{t('checkEmail')}</p>;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="locale" value={locale} />
      <label htmlFor="email" className="text-sm">
        {t('emailLabel')}
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        className="rounded-md border border-wordmark/40 bg-transparent px-3 py-2"
      />
      <button type="submit" disabled={pending} className="rounded-md bg-ivory px-3 py-2 text-charcoal disabled:opacity-60">
        {pending ? t('sending') : t('sendLink')}
      </button>
      {state.status === 'invalid' && <p role="alert">{t('invalidEmail')}</p>}
      {state.status === 'error' && <p role="alert">{t('error')}</p>}
    </form>
  );
}
