import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from '@/lib/env';
import { appNextPath, localeOfPath } from '@/lib/next-path';
import { allowedOrigins, isSameOriginForm } from '@/lib/security/origin';
import { createClient } from '@/lib/supabase/server';

/**
 * Keluar. Form boleh bawa `next` (path situs sendiri, divalidasi `appNextPath`): dipakai "Bukan kamu? Ganti akun"
 * (AccountLine, B) biar balik ke login lalu ke halaman yang sama. Tanpa `next` → halaman depan.
 */
export async function POST(request: NextRequest) {
  // Form dari situs lain nggak boleh ngeluarin orang (logout CSRF).
  if (!isSameOriginForm(request, allowedOrigins(request, publicEnv().NEXT_PUBLIC_SITE_URL))) {
    return new NextResponse(null, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const raw = form?.get('next');
  const supabase = await createClient();
  await supabase.auth.signOut();
  if (typeof raw === 'string' && raw) {
    const locale = localeOfPath(raw);
    const next = appNextPath(raw, locale);
    return NextResponse.redirect(new URL(`/${locale}/login?next=${encodeURIComponent(next)}`, request.nextUrl.origin), { status: 303 });
  }
  return NextResponse.redirect(new URL('/', request.nextUrl.origin), { status: 303 });
}
