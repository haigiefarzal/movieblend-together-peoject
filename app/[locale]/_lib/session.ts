import 'server-only';
import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { ownProfile } from '@/lib/profile/me.server';
import { createClient } from '@/lib/supabase/server';

/**
 * Sesi buat halaman B (server component). Dipanggil per halaman, BUKAN di [locale]/layout, biar halaman publik tetap statis.
 * `cache` = sekali per request walau dipanggil layout + halaman.
 */
export const getSessionUser = cache(async () => {
  // Baca cookie DULUAN, di luar try. Ini sinyal ke Next bahwa halaman ini per request (dinamis). Kalau sinyalnya ikut
  // ketangkep catch, Next ngira halamannya statis: versi "belum login" (redirect ke login) kebakar ke HTML build dan
  // dikirim ke semua orang, termasuk yang udah login.
  await cookies();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch (e) {
    unstable_rethrow(e);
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
