import 'server-only';
import { HttpError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Konfirmasi umur, sekali seumur akun (A7). Di bawah 13: tahun lahir nggak disimpan, akun dikunci dari Lobi
 * (Blend tetap jalan). Dewasa = umur minimum (ulang tahun dianggap belum lewat) >= 18.
 */
export async function setBirthYear(userId: string, birthYear: number): Promise<{ isAdult: boolean }> {
  const { data, error } = await createAdminClient().rpc('set_birth_year', { p_user: userId, p_year: birthYear });
  if (error) {
    if (error.code === '22023') throw new HttpError('invalid_body', 400);
    throw error;
  }
  const result = data as { status?: string; isAdult?: boolean } | null;
  if (result?.status === 'already_set') throw new HttpError('age_already_set', 409);
  if (result?.status === 'too_young') throw new HttpError('too_young', 403);
  if (result?.status !== 'ok') throw new Error(`set_birth_year: ${result?.status ?? 'null'}`);
  return { isAdult: result.isAdult === true };
}
