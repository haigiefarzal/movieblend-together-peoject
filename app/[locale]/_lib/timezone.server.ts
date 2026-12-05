import 'server-only';
import { cookies } from 'next/headers';
import { TZ_COOKIE, validTimeZone } from './timezone';

/** Zona waktu buat format tanggal di halaman login: Profile dulu, lalu cookie browser, lalu undefined (UTC server). */
export async function viewerTimeZone(profileTimeZone: string | null | undefined): Promise<string | undefined> {
  const own = validTimeZone(profileTimeZone);
  if (own) return own;
  return validTimeZone((await cookies()).get(TZ_COOKIE)?.value) ?? undefined;
}
