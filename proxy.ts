import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { updateSession } from './lib/supabase/proxy';

const handleI18n = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  // Callback auth nggak pakai prefix locale.
  const response = request.nextUrl.pathname.startsWith('/auth') ? NextResponse.next({ request }) : handleI18n(request);
  return updateSession(request, response);
}

export const config = {
  // Semua path kecuali aset statis, file berekstensi, dan /api. Route handler refresh sesinya sendiri
  // (lib/supabase/server.ts bisa nulis cookie di sana). Penting: route API yang di-cache publik (kartu share,
  // profil publik) nggak boleh pernah bawa Set-Cookie sesi dari proxy.
  matcher: ['/((?!api/|_next|_vercel|.*\\..*).*)'],
};
