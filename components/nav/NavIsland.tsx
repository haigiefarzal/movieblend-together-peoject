'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/ui/Logo';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Link, usePathname } from '@/i18n/navigation';

export interface NavUser {
  email: string | null;
  username: string | null;
  /** URL PFP (bucket kita) atau null. */
  pfp: string | null;
}

/**
 * Navigasi melayang (docs/design.md): pulau kaca selebar isinya. CTA "Ajak Blend" selalu ada (CLAUDE.md: tiap layar
 * punya jalan balik ke Blend). Email yang lagi login kelihatan di menu akun (mitigasi login-CSRF, docs/security.md).
 */
export function NavIsland({ user, lobby = false }: { user: NavUser; lobby?: boolean }) {
  const t = useTranslations();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const links = [
    { href: '/home', label: t('nav.home') },
    { href: '/wardrobe', label: t('identity.wardrobe') },
    ...(lobby ? [{ href: '/lobby', label: t('nav.lobby') }] : []),
  ];
  const initial = (user.username ?? user.email ?? '?').slice(0, 1).toUpperCase();

  return (
    <header className="pointer-events-none sticky top-0 z-40 flex justify-center px-3 pt-3 sm:pt-4">
      <a href="#main" className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-control focus:bg-text focus:px-4 focus:py-2 focus:text-bg">
        {t('nav.skip')}
      </a>
      <nav
        aria-label={t('nav.main')}
        className="pointer-events-auto flex w-full max-w-3xl items-center gap-1 rounded-nav border border-line bg-bg/80 p-1.5 shadow-[0_2px_8px_rgb(0_0_0/0.35)] backdrop-blur-[9px] sm:w-auto"
      >
        <Link href="/home" className="flex h-11 shrink-0 items-center rounded-control px-2" aria-label={t('nav.home')}>
          <Logo variant="mark" width={34} />
        </Link>
        <ul className="hidden min-w-0 items-center sm:flex">
          {links.map((l) => {
            const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'flex h-11 items-center rounded-control px-3 text-sm transition-colors duration-150',
                    active ? 'bg-surface-2 text-text' : 'text-muted hover:text-text',
                  )}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <span className="flex-1" />
        <Link href="/blend/new" className={buttonClass('blend', 'h-11 whitespace-nowrap px-4')}>
          <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
        </Link>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={t('nav.menu')}
            onClick={() => setOpen((v) => !v)}
            className="flex size-11 items-center justify-center rounded-control hover:bg-surface"
          >
            {user.pfp ? (
              // eslint-disable-next-line @next/next/no-img-element -- PFP dari bucket kita, udah 512 WebP
              <img src={user.pfp} alt="" className="size-8 rounded-full object-cover" />
            ) : (
              <span className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-sm font-medium">{initial}</span>
            )}
          </button>
          {open && (
            <div role="menu" className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-nav border border-line bg-surface p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
              {user.email && (
                <p className="truncate px-3 pb-2 pt-1.5 text-xs text-subtle" title={user.email}>
                  {t('nav.signedInAs', { email: user.email })}
                </p>
              )}
              {links.map((l) => (
                <MenuLink key={l.href} href={l.href} onClick={() => setOpen(false)} className="sm:hidden">
                  {l.label}
                </MenuLink>
              ))}
              {user.username && (
                <MenuLink href={`/u/${user.username}`} onClick={() => setOpen(false)}>
                  {t('nav.profile')}
                </MenuLink>
              )}
              <MenuLink href="/settings" onClick={() => setOpen(false)}>
                {t('nav.settings')}
              </MenuLink>
              <form action="/auth/signout" method="post">
                <button type="submit" role="menuitem" className="flex h-11 w-full items-center rounded-control px-3 text-left text-sm text-muted hover:bg-surface-2 hover:text-text">
                  {t('auth.signOut')}
                </button>
              </form>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}

function MenuLink({ href, onClick, className, children }: { href: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} role="menuitem" onClick={onClick} className={cx('flex h-11 items-center rounded-control px-3 text-sm text-text hover:bg-surface-2', className)}>
      {children}
    </Link>
  );
}
