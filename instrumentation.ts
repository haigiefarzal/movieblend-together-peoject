import type { Instrumentation } from 'next';

/**
 * Error server yang lolos dari route() (render halaman, server action, proxy) -> log Vercel + ops_events.
 * Sumber pakai pola route (`/[locale]/invite/[token]`), bukan URL asli, jadi token & query nggak ikut kesimpan.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { recordError } = await import('./lib/ops/log.server');
  const digest = typeof error === 'object' && error !== null && 'digest' in error ? String(error.digest) : undefined;
  await recordError(`${context.routeType} ${context.routePath}`, error, { digest });
};
