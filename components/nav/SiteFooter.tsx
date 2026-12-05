import { useTranslations } from 'next-intl';
import { ART, PixelArt } from '@/components/ui/PixelArt';
import { Stripes } from '@/components/ui/Stripes';
import { Link } from '@/i18n/navigation';
import { LocaleSwitch } from './LocaleSwitch';

/** Penutup halaman publik: garis horizon 6 warna → adegan atap → tautan kecil. */
export function SiteFooter({ scene = true }: { scene?: boolean }) {
  const t = useTranslations('home');
  return (
    <footer className="mt-auto">
      <Stripes />
      {scene && (
        <div className="relative">
          <PixelArt src={ART.rooftop.src} width={ART.rooftop.width} height={ART.rooftop.height} alt={t('closingAlt')} className="h-[42vw] max-h-[420px] min-h-[200px] w-full object-cover" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-bg to-transparent" />
        </div>
      )}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/about" className="flex h-11 items-center rounded-control px-2.5 text-subtle hover:text-text">
            {t('about')}
          </Link>
          <Link href="/privacy" className="flex h-11 items-center rounded-control px-2.5 text-subtle hover:text-text">
            {t('privacy')}
          </Link>
        </nav>
        <LocaleSwitch />
      </div>
    </footer>
  );
}
