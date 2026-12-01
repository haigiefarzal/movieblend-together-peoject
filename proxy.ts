import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { updateSession } from './lib/supabase/proxy';

const handleI18n = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // API dan callback auth nggak pakai prefix locale.
  const skipI18n = pathname.startsWith('/api') || pathname.startsWith('/auth');
  const response = skipI18n ? NextResponse.next({ request }) : handleI18n(request);
  return updateSession(request, response);
}

export const config = {
  // Semua path kecuali aset statis dan file berekstensi.
  matcher: ['/((?!_next|_vercel|.*\\..*).*)'],
};
