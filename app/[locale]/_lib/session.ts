import 'server-only';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { ownProfile } from '@/lib/profile/me.server';
import { createClient } from '@/lib/supabase/server';

/**
 * Sesi buat halaman B (server component). Dipanggil per halaman, BUKAN di [locale]/layout, biar halaman publik tetap statis.
 * `cache` = sekali per request walau dipanggil layout + halaman.
 */
export const getSessionUser = cache(async () => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    // Tanpa env Supabase (dev UI) → anggap belum login.
    return null;
  }
});

export const getOwnProfile = cache(async (userId: string) => ownProfile(userId));

/** Wajib login: kalau belum, ke /<locale>/login?next=<path sekarang>. */
export async function requireUser(locale: string, next: string) {
  const user = await getSessionUser();
  if (!user) redirect({ href: { pathname: '/login', query: { next } }, locale });
  return user!;
}
