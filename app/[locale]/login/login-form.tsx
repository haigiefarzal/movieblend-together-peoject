'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { sendMagicLink, type MagicLinkState } from './actions';

export function LoginForm({ locale }: { locale: string }) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<MagicLinkState, FormData>(sendMagicLink, { status: 'idle' });

  if (state.status === 'sent') {
    return (
      <p role="status" className="rounded-card border border-line bg-surface px-5 py-4 text-center text-sm text-muted">
        {t('checkEmail')}
      </p>
    );
  }

  const invalid = state.status === 'invalid';

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="locale" value={locale} />
      <label htmlFor="email" className="mb-label">
        {t('emailLabel')}
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        aria-invalid={invalid || undefined}
        aria-describedby={state.status !== 'idle' ? 'login-msg' : undefined}
        className="h-12 rounded-control border border-line-strong bg-surface px-4 text-base text-text placeholder:text-subtle focus:border-text focus:outline-none aria-[invalid]:border-accent-a"
      />
      <Button type="submit" disabled={pending} className="mt-2 h-12">
        {pending ? t('sending') : t('sendLink')}
      </Button>
      {invalid && (
        <p id="login-msg" role="alert" className="text-sm text-muted">
          {t('invalidEmail')}
        </p>
      )}
      {state.status === 'error' && (
        <p id="login-msg" role="alert" className="text-sm text-muted">
          {t('error')}
        </p>
      )}
    </form>
  );
}
