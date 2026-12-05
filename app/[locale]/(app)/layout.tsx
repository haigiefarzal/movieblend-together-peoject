import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { AppScene } from '@/components/nav/AppScene';
import { NavIsland } from '@/components/nav/NavIsland';
import { Stripes } from '@/components/ui/Stripes';
import { getOwnProfile, getSessionUser } from '../_lib/session';
import { viewerTimeZone } from '../_lib/timezone.server';

/**
 * Halaman yang wajib login (Orang B tiruan/haigie). Halaman publik (landing, undangan, profil publik) nggak lewat sini
 * biar tetap statis/cepat.
 *
 * Redirect ke login dilakukan TIAP HALAMAN (`requireUser(locale, path)`), karena cuma halaman yang tahu path-nya buat
 * `next`. Layout jalan paralel dengan halaman, jadi di sini cuma baca sesi (di-cache per request). Tes struktural
 * (tests/unit/app-pages.test.ts) mastiin tiap page di grup ini manggil requireUser.
 */
export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return <>{children}</>;
  const me = await getOwnProfile(user.id).catch(() => null);
  // Profile dulu, lalu zona browser (cookie `mb_tz`), biar jam di client nggak jatuh ke UTC server.
  const timeZone = await viewerTimeZone(me?.timeZone);

  return (
    <NextIntlClientProvider timeZone={timeZone}>
      {/* Stacking context sendiri biar latar adegan (-z-10) ada di atas warna body tapi di bawah semua isi. */}
      <div className="relative isolate flex flex-1 flex-col">
        <AppScene />
        <NavIsland
          user={{ email: user.email ?? null, username: me?.verified ? me.username : null, pfp: me?.loadout.pfp?.url ?? null }}
          lobby={process.env.LOBBY_ENABLED === 'true'}
        />
        <div id="main" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
          {children}
        </div>
        <Stripes className="mt-auto opacity-80" />
      </div>
    </NextIntlClientProvider>
  );
}
