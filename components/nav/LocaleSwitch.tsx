'use client';

import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/components/ui/cx';
import { Link, usePathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

/** Ganti bahasa di halaman yang sama. Nama bahasa ditulis dalam bahasanya sendiri (bukan teks UI yang diterjemahin). */
const NATIVE: Record<string, string> = { en: 'English', id: 'Bahasa Indonesia' };

export function LocaleSwitch({ className }: { className?: string }) {
  const t = useTranslations('home');
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t('language')} className={cx('flex items-center gap-1 text-sm', className)}>
      {routing.locales.map((l) => (
        <Link
          key={l}
          href={pathname}
          locale={l}
          lang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={cx('flex h-11 items-center rounded-control px-2.5', l === locale ? 'text-text' : 'text-subtle hover:text-text')}
        >
          {NATIVE[l] ?? l}
        </Link>
      ))}
    </nav>
  );
}
