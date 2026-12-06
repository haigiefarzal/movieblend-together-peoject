import 'server-only';
import { logError } from '@/lib/ops/log.server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Admin item (tabel `admins`, cuma diisi lewat SQL Editor): boleh makai semua item aktif tanpa syarat, termasuk item
 * yang ditambah nanti. Aturan aslinya di database (`equip_item`); di sini cuma buat tampilan Ruang Ganti + aset premium.
 * Gagal baca = dianggap bukan admin (gagal tertutup).
 */
export async function isItemAdmin(userId: string): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc('is_admin', { p_user: userId });
  if (error) {
    logError('items.admin', error);
    return false;
  }
  return data === true;
}
