'use client';

import Script from 'next/script';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { TURNSTILE_FIELD, type TurnstileAction } from '@/lib/security/turnstile-names';

/** Bagian API global `window.turnstile` yang dipakai (https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/). */
interface TurnstileApi {
  render(
    el: HTMLElement,
    options: {
      sitekey: string;
      action?: string;
      theme?: 'auto' | 'light' | 'dark';
      size?: 'normal' | 'flexible' | 'compact';
      appearance?: 'always' | 'execute' | 'interaction-only';
      'response-field-name'?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ): string;
  reset(id: string): void;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/**
 * Widget anti-bot Cloudflare Turnstile (A, hari 12–13; tampilannya boleh dirapiin B).
 * - Di dalam <form>: nambah input tersembunyi `cf-turnstile-response` otomatis.
 * - Buat fetch (mis. bikin undangan): ambil token lewat `onToken`, kirim di header `x-turnstile-token`.
 * Token cuma sekali pakai: ganti `resetKey` tiap habis submit biar dapet token baru.
 * Tanpa `siteKey` (dev lokal) widget nggak dirender dan server ngelewatin cek-nya.
 * Muncul cuma kalau Cloudflare butuh interaksi (`interaction-only`), jadi biasanya nggak keliatan.
 */
export function TurnstileField({
  siteKey,
  action,
  onToken,
  resetKey,
}: {
  siteKey: string | undefined;
  action: TurnstileAction;
  onToken?: (token: string | null) => void;
  resetKey?: unknown;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const emit = useEffectEvent((token: string | null) => onToken?.(token));

  useEffect(() => {
    const api = window.turnstile;
    if (!ready || !siteKey || !api || !container.current) return;
    const id = api.render(container.current, {
      sitekey: siteKey,
      action,
      theme: 'dark',
      size: 'flexible',
      appearance: 'interaction-only',
      'response-field-name': TURNSTILE_FIELD,
      callback: (token) => emit(token),
      'expired-callback': () => emit(null),
      'error-callback': () => emit(null),
    });
    widget.current = id;
    return () => {
      api.remove(id);
      widget.current = null;
    };
  }, [ready, siteKey, action]);

  useEffect(() => {
    if (resetKey === undefined || !widget.current) return;
    window.turnstile?.reset(widget.current);
    emit(null);
  }, [resetKey]);

  if (!siteKey) return null;
  return (
    <>
      <Script src={SCRIPT} strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={container} />
    </>
  );
}
