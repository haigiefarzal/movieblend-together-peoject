'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState, useSyncExternalStore } from 'react';
import { TurnstileField } from '@/components/security/TurnstileField';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { sendMagicLink, signInWithGoogle, type MagicLinkState } from './actions';
import { isInAppBrowser } from './in-app';

const noSubscribe = () => () => {};
/** Dibaca setelah hydrate (server selalu `false`), biar HTML server = HTML client. */
const useInAppBrowser = () => useSyncExternalStore(noSubscribe, () => isInAppBrowser(navigator.userAgent), () => false);

export type LoginNotice = 'link' | 'limited' | 'oauth';

export function LoginForm({
  locale,
  next,
  google,
  turnstileSiteKey,
  notice,
}: {
  locale: string;
  /** Halaman tujuan setelah login (udah divalidasi di server, divalidasi ulang di action). */
  next: string;
  /** Tombol Google cuma muncul kalau provider-nya udah dinyalain di Supabase (AUTH_GOOGLE_ENABLED). */
  google: boolean;
  turnstileSiteKey: string | undefined;
  notice?: LoginNotice;
}) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<MagicLinkState, FormData>(sendMagicLink, { status: 'idle' });
  const [token, setToken] = useState<string | null>(null);
  const inApp = useInAppBrowser();

  if (state.status === 'sent' || state.status === 'paused') {
    return (
      <p role="status" className="rounded-card border border-line bg-surface px-5 py-4 text-center text-sm text-muted">
        {t(state.status === 'sent' ? 'checkEmail' : 'paused')}
      </p>
    );
  }

  const invalid = state.status === 'invalid';
  const waitingForCaptcha = Boolean(turnstileSiteKey) && !token;
  const message =
    state.status === 'invalid'
      ? t('invalidEmail')
      : state.status === 'captcha'
        ? t('captcha')
        : state.status === 'limited'
          ? t('limited', { minutes: state.retryMinutes ?? 15 })
          : state.status === 'error'
            ? t('error')
            : notice === 'limited'
              ? t('limited', { minutes: 10 })
              : notice
                ? t(notice === 'link' ? 'linkError' : 'oauthError')
                : null;

  return (
    <div className="flex flex-col gap-5">
      {google && (
        <>
          {inApp ? (
            // Google nolak OAuth di browser dalam aplikasi (`disallowed_useragent`): kasih jalan keluar, bukan tombol yang pasti gagal.
            <div className="flex flex-col gap-3 rounded-card border border-line bg-surface px-4 py-4">
              <p className="text-sm text-muted text-pretty">{t('inAppGoogle')}</p>
              <CopyButton value={window.location.href} label={t('copyPageLink')} doneLabel={t('pageLinkCopied')} className="h-11 w-full" />
            </div>
          ) : (
            <form action={signInWithGoogle}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="next" value={next} />
              <Button type="submit" variant="secondary" className="h-12 w-full">
                <GoogleMark />
                {t('google')}
              </Button>
            </form>
          )}
          <div className="flex items-center gap-3 text-xs text-subtle" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            {t('or')}
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />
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
          aria-describedby={message ? 'login-msg' : undefined}
          className="h-12 rounded-control border border-line-strong bg-surface px-4 text-base text-text placeholder:text-subtle focus:border-text focus:outline-none aria-[invalid]:border-accent-a"
        />
        <TurnstileField siteKey={turnstileSiteKey} action="login" onToken={setToken} resetKey={state} />
        <Button type="submit" disabled={pending || waitingForCaptcha} className="mt-2 h-12">
          {pending ? t('sending') : waitingForCaptcha ? t('verifying') : t('sendLink')}
        </Button>
        {message && (
          <p id="login-msg" role="alert" className="text-sm text-muted">
            {message}
          </p>
        )}
      </form>
    </div>
  );
}

/** Logo "G" Google (warna resmi, sesuai pedoman tombol Sign in with Google). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
