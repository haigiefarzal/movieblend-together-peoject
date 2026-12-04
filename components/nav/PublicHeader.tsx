import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Link } from '@/i18n/navigation';

/**
 * Kepala halaman publik (undangan, About, Privasi, profil publik). Sengaja nggak baca sesi sendiri: halaman yang
 * udah tahu status login ngoper `signedIn`, sisanya tetap statis.
 */
export async function PublicHeader({ signedIn = false, next }: { signedIn?: boolean; next?: string }) {
  const t = await getTranslations();
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
      <Link href={signedIn ? '/home' : '/'} className="rounded-control py-2">
        <Logo width={96} />
      </Link>
      {signedIn ? (
        <Link href="/home" className={buttonClass('secondary', 'px-4')}>
          {t('nav.home')}
        </Link>
      ) : (
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className={buttonClass('secondary', 'px-4')}>
          {t('home.signIn')}
        </Link>
      )}
    </header>
  );
}
