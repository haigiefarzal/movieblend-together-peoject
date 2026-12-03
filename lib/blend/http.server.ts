import 'server-only';
import { createClient } from '@/lib/supabase/server';

/** Cek keanggotaan lewat sesi user (RLS): bukan anggota -> false. Lapisan kedua di atas cek di service. */
export async function rlsCanSeeBlend(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('blends').select('id').eq('id', id).maybeSingle();
  return !error && Boolean(data);
}
