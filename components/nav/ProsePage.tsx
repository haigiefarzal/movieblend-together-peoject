import type { ReactNode } from 'react';
import { PublicHeader } from './PublicHeader';
import { SiteFooter } from './SiteFooter';

/** Kerangka halaman teks panjang yang publik (About, Privasi): satu kolom ≤ 65 karakter, judul pixel. */
export function ProsePage({ title, lede, children }: { title: string; lede?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col">
      <PublicHeader />
      <article className="mx-auto w-full max-w-2xl flex-1 px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <h1 className="font-display text-display-md text-balance">{title}</h1>
        {lede && <p className="mt-4 text-lg leading-relaxed text-muted">{lede}</p>}
        <div className="mt-10 flex flex-col gap-10">{children}</div>
      </article>
      <SiteFooter />
    </main>
  );
}

export function ProseSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-display-sm">{title}</h2>
      <div className="flex max-w-[65ch] flex-col gap-3 text-base leading-relaxed text-text/90">{children}</div>
    </section>
  );
}

export const proseLink = 'underline decoration-line-strong underline-offset-4 hover:decoration-text';
