import 'server-only';
import { fail } from '@/lib/api/http';
import { createClient } from '@/lib/supabase/server';
import { BlendError } from './service';

export function blendErrorResponse(error: unknown) {
  if (error instanceof BlendError) return fail(error.code, error.status);
  console.error('blend api failed', error instanceof Error ? error.message : error);
  return fail('unavailable', 503);
}

/** Cek keanggotaan lewat sesi user (RLS): bukan anggota -> null. Lapisan kedua di atas cek di service. */
export async function rlsCanSeeBlend(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('blends').select('id').eq('id', id).maybeSingle();
  return !error && Boolean(data);
}
