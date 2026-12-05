import 'server-only';
import { createClient } from '@/lib/supabase/server';

/**
 * Cek keanggotaan lewat sesi user (RLS): bukan anggota -> false. Lapisan kedua di atas cek di service.
 * Database gangguan = lempar (jadi 503 yang bisa dicoba lagi), bukan 404 yang bikin UI ngira blend-nya hilang.
 */
export async function rlsCanSeeBlend(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('blends').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
