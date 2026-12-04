'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { cx } from '@/components/ui/cx';
import { Link, usePathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

/**
 * Nama bahasa dalam bahasanya sendiri (English, Indonesia, …) dari `Intl.DisplayNames`, bukan daftar yang ditulis
 * tangan: locale baru di `routing` otomatis kebaca. Huruf pertama dibesarin sesuai locale itu.
 */
function nativeName(l: string): string {
  try {
    const name = new Intl.DisplayNames([l], { type: 'language' }).of(l) ?? l;
    return name.charAt(0).toLocaleUpperCase(l) + name.slice(1);
  } catch {
    return l;
  }
}

/**
 * Ganti bahasa di halaman yang sama, query ikut kebawa (mis. `/en/login?next=/en/invite/abc` → `/id/login?next=…`,
 * biar undangan nggak hilang). `useSearchParams` dibungkus Suspense: halaman statis dirender tanpa query dulu,
 * lalu link-nya dilengkapi di browser.
 */
export function LocaleSwitch({ className }: { className?: string }) {
  return (
    <Suspense fallback={<LocaleLinks className={className} query={undefined} />}>
      <WithQuery className={className} />
    </Suspense>
  );
}

function WithQuery({ className }: { className?: string }) {
  const search = useSearchParams();
  const query = search.size ? Object.fromEntries(search.entries()) : undefined;
  return <LocaleLinks className={className} query={query} />;
}

function LocaleLinks({ className, query }: { className?: string; query: Record<string, string> | undefined }) {
  const t = useTranslations('home');
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t('language')} className={cx('flex items-center gap-1 text-sm', className)}>
      {routing.locales.map((l) => (
        <Link
          key={l}
          href={query ? { pathname, query } : pathname}
          locale={l}
          lang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={cx('flex h-11 items-center rounded-control px-2.5', l === locale ? 'text-text' : 'text-subtle hover:text-text')}
        >
          {nativeName(l)}
        </Link>
      ))}
    </nav>
  );
}
