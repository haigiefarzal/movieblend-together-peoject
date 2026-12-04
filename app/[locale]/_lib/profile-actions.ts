'use server';

import { hitLimit } from '@/lib/security/rate-limit.server';
import { createClient } from '@/lib/supabase/server';
import { logError } from '@/lib/ops/log.server';
import { getSessionUser } from './session';
import { basicsFromForm, basicsSchema, privacyFromForm, privacySchema } from './profile-schema';

/**
 * Server action pengaturan profil (Orang B tiruan/haigie). Nulis pakai sesi user, jadi RLS + column grant tetap
 * yang jaga (cuma baris sendiri, cuma kolom region/locale/time_zone/signature_color/privacy). Next ngecek Origin
 * server action sendiri (CSRF). Hasil: `{ ok }` atau `{ error: <kode error.*> }`.
 */
export type ActionState = { ok: true; at: number } | { ok: false; error: string; at: number } | null;

async function guard(): Promise<{ userId: string } | { error: string }> {
  const user = await getSessionUser();
  if (!user) return { error: 'unauthorized' };
  const verdict = await hitLimit('userWrite', user.id);
  if (!verdict.allowed) return { error: 'rate_limited' };
  return { userId: user.id };
}

export async function saveBasics(_prev: ActionState, form: FormData): Promise<ActionState> {
  const at = Date.now();
  const g = await guard();
  if ('error' in g) return { ok: false, error: g.error, at };
  const parsed = basicsSchema.safeParse(basicsFromForm(form));
  if (!parsed.success) return { ok: false, error: 'invalid_body', at };
  const { region, timeZone, signatureColor, locale } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({ region, time_zone: timeZone, signature_color: signatureColor, locale })
    .eq('id', g.userId);
  if (error) {
    logError('settings.basics', error);
    return { ok: false, error: 'unavailable', at };
  }
  return { ok: true, at };
}

export async function savePrivacy(_prev: ActionState, form: FormData): Promise<ActionState> {
  const at = Date.now();
  const g = await guard();
  if ('error' in g) return { ok: false, error: g.error, at };
  const parsed = privacySchema.safeParse(privacyFromForm(form));
  if (!parsed.success) return { ok: false, error: 'invalid_body', at };
  const supabase = await createClient();
  // Objek penuh. Kalau umur belum dikonfirmasi 18+, trigger database nimpa jadi privat (UI juga ngunci kontrolnya).
  const { error } = await supabase.from('profiles').update({ privacy: parsed.data }).eq('id', g.userId);
  if (error) {
    logError('settings.privacy', error);
    return { ok: false, error: 'unavailable', at };
  }
  return { ok: true, at };
}
