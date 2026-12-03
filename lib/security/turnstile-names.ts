/** Nama yang dipakai bareng widget (client) dan server. Sengaja file terpisah tanpa kode server. */
export const TURNSTILE_FIELD = 'cf-turnstile-response';
export const TURNSTILE_HEADER = 'x-turnstile-token';
export type TurnstileAction = 'invite' | 'login' | 'chat' | 'report';
