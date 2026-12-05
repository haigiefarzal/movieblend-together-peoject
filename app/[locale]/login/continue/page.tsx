import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { redirect } from '@/i18n/navigation';
import { appNextPath } from '@/lib/next-path';

const TOKEN_HASH = /^[A-Za-z0-9_-]{1,512}$/;
const TYPES = new Set(['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change']);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'auth.continue' });
  // URL halaman ini bawa token_hash: jangan diindeks, dan referrer cuma ke situs sendiri. Bukan `no-referrer`: itu bikin
  // form POST "Lanjut masuk" ngirim `Origin: null` (isSameOriginForm tetap nerima lewat Sec-Fetch-Site, tapi Origin asli
  // lebih kuat buat browser yang belum kirim Sec-Fetch-Site).
  return { title: t('title'), robots: { index: false, follow: false }, referrer: 'same-origin' };
}

/**
 * "Lanjut masuk" (review launch 5 Des). Link di email login nggak langsung masukin orang: pemindai link email
 * (Outlook Safe Links, gateway kantor) buka link duluan pakai GET dan bakal makan tokennya. Di sini token baru dipakai
 * pas orangnya mencet tombol (form POST ke /auth/confirm, cuma dari situs sendiri).
 */
export default async function LoginContinuePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[]; next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const tokenHash = typeof sp.token_hash === 'string' && TOKEN_HASH.test(sp.token_hash) ? sp.token_hash : null;
  const type = typeof sp.type === 'string' && TYPES.has(sp.type) ? sp.type : null;
  if (!tokenHash || !type) redirect({ href: '/login?error=link', locale });
  const next = appNextPath(typeof sp.next === 'string' ? sp.next : null, locale);
  const t = await getTranslations('auth.continue');

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-5 py-12">
        <Logo variant="mark" width={64} className="self-center" />
        <div className="flex flex-col items-center gap-3 text-center">
          <MotifSprite motif="popcorn" className="w-9" />
          <h1 className="font-display text-display-sm text-balance">{t('title')}</h1>
          <p className="text-sm text-muted text-pretty">{t('body')}</p>
        </div>
        <form method="post" action="/auth/confirm" className="flex flex-col gap-3">
          <input type="hidden" name="token_hash" value={tokenHash ?? ''} />
          <input type="hidden" name="type" value={type ?? ''} />
          <input type="hidden" name="next" value={next} />
          <Button type="submit" className="h-12 w-full">
            {t('button')}
          </Button>
        </form>
        <p className="text-center text-xs text-subtle text-pretty">{t('why')}</p>
      </div>
      <SiteFooter />
    </main>
  );
}
