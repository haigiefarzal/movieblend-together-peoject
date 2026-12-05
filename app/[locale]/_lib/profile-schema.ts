import { z } from 'zod';
import { routing } from '@/i18n/routing';
import { MINOR_PRIVACY, type Privacy } from './profile-options';

/**
 * Validasi data profil yang boleh diubah pemiliknya sendiri (/start, /settings). Sama persis dengan constraint &
 * column grant di database (supabase/migrations/20261201000000_init.sql + 20261213000001_hardening.sql), jadi input
 * yang lolos di sini nggak bakal ditolak Postgres. Username sengaja nggak ada: cuma server yang nulis (verifikasi MB-XXXX).
 */

export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const regionField = z.string().regex(/^[A-Z]{2}$/);
export const timeZoneField = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_+/-]+$/)
  .refine(isTimeZone);
export const signatureField = z.string().regex(/^#[0-9A-Fa-f]{6}$/).transform((s) => s.toUpperCase());
export const localeField = z.enum(routing.locales);

export const basicsSchema = z
  .object({ region: regionField, timeZone: timeZoneField, signatureColor: signatureField, locale: localeField })
  .strict();
export type Basics = z.infer<typeof basicsSchema>;

export const privacySchema = z
  .object({
    showInLobby: z.boolean(),
    shelf: z.enum(['public', 'mutuals', 'private']),
    chat: z.enum(['mutuals', 'requests', 'nobody']),
  })
  .strict() satisfies z.ZodType<Privacy>;

/** Baca objek privasi dari database dengan aman (bentuk lama/aneh -> default privat). */
export function readPrivacy(raw: unknown): Privacy {
  const parsed = privacySchema.safeParse(raw);
  return parsed.success ? parsed.data : MINOR_PRIVACY;
}

/** Ambil isi FormData jadi objek biasa (checkbox: "on" -> true, nggak ada -> false). */
export function basicsFromForm(form: FormData) {
  return {
    region: String(form.get('region') ?? ''),
    timeZone: String(form.get('timeZone') ?? ''),
    signatureColor: String(form.get('signatureColor') ?? ''),
    locale: String(form.get('locale') ?? ''),
  };
}

export function privacyFromForm(form: FormData) {
  return {
    showInLobby: form.get('showInLobby') === 'on',
    shelf: String(form.get('shelf') ?? ''),
    chat: String(form.get('chat') ?? ''),
  };
}
