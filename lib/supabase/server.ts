import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { publicEnv } from '@/lib/env';
import type { Database } from './database.types';

/**
 * Client Supabase atas nama user yang login (server component, route handler, server action).
 * Pakai sesi dari cookie, jadi RLS berlaku penuh. Bikin baru tiap request, jangan disimpan global.
 */
export async function createClient() {
  const env = publicEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Dipanggil dari server component: cookie nggak bisa ditulis di sini. Aman, proxy yang refresh sesi.
        }
      },
    },
  });
}

/** User yang login, diverifikasi ke server Auth (bukan cuma baca cookie). null kalau belum login. */
export async function getUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}
