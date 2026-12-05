'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { cx } from '@/components/ui/cx';
import { DEVELOPERS, type ContactPlatform } from './developers';

/**
 * Tombol "hubungi developer" di kepala halaman publik (kiri Sign in). Logo GitHub + TikTok satu warna (abu wordmark,
 * gading pas hover/fokus), tanpa latar. Dipencet → panel dua developer, tiap orang link GitHub + TikTok.
 *
 * Pola disclosure (sama dengan menu akun NavIsland): tombol `aria-expanded`, isi = link biasa, Escape / klik di luar
 * nutup, Escape balikin fokus ke tombol. Panel nempel ke `<header>` (yang manggil wajib kasih `relative`), bukan ke
 * tombol, biar di HP 390 px nggak kepotong layar.
 *
 * Huruf: judul + nama "Developer" Instrument Serif (serif display ramping, udah dimuat di semua halaman), baris link
 * Geist biar gampang dibaca.
 */
export function ContactDevelopers({ className }: { className?: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={className}
      onBlur={(e) => {
        // Tab keluar dari tombol + panel = tutup (fokus nggak boleh nyangkut di panel yang ketutup visual).
        if (open && rootRef.current && e.relatedTarget && !rootRef.current.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t('contact.open')}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          'flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-control px-2.5 text-wordmark outline-none transition-colors duration-150',
          'hover:text-ivory focus-visible:text-ivory focus-visible:ring-2 focus-visible:ring-text aria-expanded:text-ivory',
        )}
      >
        <PlatformMark platform="github" className="size-[18px]" />
        <PlatformMark platform="tiktok" className="size-[18px]" />
      </button>

      {open && <ContactPanel id={panelId} onPick={() => setOpen(false)} />}
    </div>
  );
}

/** Isi panel (dipisah biar bisa dirender di tes tanpa klik). */
export function ContactPanel({ id, onPick }: { id?: string; onPick?: () => void }) {
  const t = useTranslations();
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cx(
        'absolute right-4 top-full z-50 mt-1 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-card border border-line-strong bg-surface sm:right-6',
        'shadow-[0_28px_60px_-24px_rgba(0,0,0,0.75)]',
      )}
    >
      <div aria-hidden className="h-0.5 mb-blend-bg" />
      <div className="px-5 pb-2 pt-4">
        <h2 id={titleId} className="font-serif text-[1.625rem] leading-tight tracking-[-0.005em] text-ivory">
          {t('contact.title')}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('contact.lede')}</p>
      </div>
      <ul className="flex flex-col pb-2">
        {DEVELOPERS.map((dev, i) => (
          <li key={dev.n} className={cx('px-3 pb-2 pt-3', i > 0 && 'border-t border-line')}>
            <h3 className="px-2 font-serif text-xl italic leading-none text-ivory">{t('contact.developer', { n: dev.n })}</h3>
            <ul className="mt-2 flex flex-col">
              {dev.links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onPick}
                    className={cx(
                      'group flex min-h-12 items-center gap-3 rounded-control px-2 outline-none transition-colors duration-150',
                      'hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-2 focus-visible:ring-text',
                    )}
                  >
                    <PlatformMark platform={l.platform} className="size-5 shrink-0 text-wordmark group-hover:text-ivory group-focus-visible:text-ivory" />
                    <span className="text-sm font-medium text-ivory">{t(`contact.${l.platform}`)}</span>
                    <span className="ml-auto min-w-0 truncate text-sm text-muted">{l.handle}</span>
                    <span className="sr-only">{l.platform === 'tiktok' ? t('contact.tiktokHint') : t('common.opensNewTab')}</span>
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Logo platform satu warna (`currentColor`). GitHub: mark Octicons (MIT). TikTok: not "d" dari Simple Icons (CC0).
 * Bentuk asli tanpa diubah, cuma warnanya disamain (dua-duanya ngizinin versi satu warna buat link profil).
 */
export function PlatformMark({ platform, className }: { platform: ContactPlatform; className?: string }) {
  if (platform === 'github') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden focusable="false">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden focusable="false">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}
