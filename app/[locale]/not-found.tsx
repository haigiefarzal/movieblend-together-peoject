import { useTranslations } from 'next-intl';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { buttonClass } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';

/** 404 di dalam locale. Halaman privat (mis. blend orang lain, profil yang belum verified) juga jatuh ke sini. */
export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <MotifSprite motif="magnifier" className="w-20" />
        <h1 className="font-display text-display-md text-balance">{t('title')}</h1>
        <p className="text-sm text-muted">{t('body')}</p>
        <Link href="/" className={buttonClass('secondary')}>
          {t('back')}
        </Link>
      </div>
      <SiteFooter scene={false} />
    </main>
  );
}
