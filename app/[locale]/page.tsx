import type { Metadata } from 'next';
import { hasLocale, useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { ContactDevelopers } from '@/components/nav/ContactDevelopers';
import { SiteFooter } from '@/components/nav/SiteFooter';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { DoubleFrame } from '@/components/ui/DoubleFrame';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { Logo } from '@/components/ui/Logo';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { ART, PixelArt } from '@/components/ui/PixelArt';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { tierLabelKey } from '@/lib/engine/tier';
import { pageAlternates, siteUrl } from '@/lib/seo/site';
import type { Motif } from '@/lib/share/templates/sprites';

const STEPS: { motif: Motif; title: 'step1Title' | 'step2Title' | 'step3Title'; body: 'step1Body' | 'step2Body' | 'step3Body' }[] = [
  { motif: 'magnifier', title: 'step1Title', body: 'step1Body' },
  { motif: 'heart', title: 'step2Title', body: 'step2Body' },
  { motif: 'popcorn', title: 'step3Title', body: 'step3Body' },
];

const SHELVES = ['watchTogether', 'oneHasSeen', 'comingSoon', 'seenTogether'] as const;
/** Contoh skor per tingkat; nama tier tetap dari tierLabelKey (CLAUDE.md). */
const LADDER = [
  { range: '90–100', score: 95 },
  { range: '75–89', score: 80 },
  { range: '55–74', score: 60 },
  { range: '35–54', score: 40 },
  { range: '0–34', score: 20 },
] as const;

/** Judul halaman depan nyebut "Letterboxd blend" (kata yang dicari orang); halaman lain tetap `<judul> · MovieBlend`. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: { absolute: t('homeTitle') }, alternates: pageAlternates(locale, '') };
}

/**
 * Data terstruktur WebSite: bantu Google nampilin "MovieBlend" sebagai nama situs (bukan "vercel.app"). Isinya cuma origin
 * situs (hasil parser URL) + kode bahasa dari daftar tetap, jadi nggak mungkin ada "<" yang bisa nutup tag script.
 */
function websiteJsonLd(locale: string): string {
  const inLanguage = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  return JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'MovieBlend', url: `${new URL(siteUrl()).origin}/`, inLanguage });
}

/** Landing (Midnight Pixel). Statis: nggak baca sesi; tombol mulai ke /home yang ngarahin login kalau perlu. */
export default function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations();

  return (
    <main className="flex min-h-dvh flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: websiteJsonLd(locale) }} />
      {/* `relative z-30`: panel kontak developer nempel ke header dan harus di atas hero. */}
      <header className="relative z-30 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="rounded-control py-2">
          <Logo width={96} priority />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <ContactDevelopers />
          <Link href="/login" className={buttonClass('secondary', 'px-4')}>
            {t('home.signIn')}
          </Link>
        </div>
      </header>

      {/*
        Hero "Malam Nonton" (scripts/art/theater.ts). Pasangan di tengah-bawah adegan, jadi panel nggak boleh nutupin mereka:
        < xl panel di bawah gambar (HP: gambar di-crop ke pasangan + layar), ≥ xl panel di sepertiga kiri (kursi kosong + tirai).
        Tinggi ≥ xl = min(16:9, layar − header) biar crop cuma vertikal; crop dibagi atas (plafon) + bawah (lantai), tangan tetap keliatan.
      */}
      <section className="relative isolate">
        <PixelArt
          src={ART.theater.src}
          stillSrc={ART.theater.still}
          width={ART.theater.width}
          height={ART.theater.height}
          alt={t('home.sceneAlt')}
          priority
          className="h-[50svh] max-h-[520px] min-h-[340px] w-full object-cover object-[54%_100%] sm:aspect-[16/9] sm:h-auto sm:max-h-none sm:min-h-0 xl:max-h-[calc(100svh-7rem)] xl:object-[50%_55%]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-bg to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative mx-auto -mt-6 w-full max-w-6xl px-4 sm:-mt-2 sm:px-6 xl:absolute xl:bottom-10 xl:left-[3.5vw] xl:mt-0 xl:w-[min(28rem,31vw)] xl:max-w-none xl:px-0">
          <GlassPanel className="max-w-[500px]">
            <h1 className="font-display text-[clamp(2.1rem,4.6vw,3.4rem)] leading-[1.04] tracking-[-0.01em] text-balance xl:text-[clamp(2.4rem,3vw,3.2rem)]">{t('home.tagline')}</h1>
            <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-muted">{t('home.lede')}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/home" className={buttonClass('blend')}>
                <ButtonLabel chevron>{t('home.start')}</ButtonLabel>
              </Link>
            </div>
          </GlassPanel>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-4 py-16 sm:px-6 sm:py-24">
        <section aria-labelledby="how-h">
          <h2 id="how-h" className="font-display text-display-md">
            {t('home.howTitle')}
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <DoubleFrame className="h-full" innerClassName="flex h-full flex-col gap-4 p-5">
                  <div className="flex items-end justify-between">
                    <MotifSprite motif={s.motif} className="w-14" />
                    <span className="font-pixel text-3xl leading-none text-subtle" aria-hidden>
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="text-lg font-medium">{t(`home.${s.title}`)}</h3>
                  <p className="text-sm leading-relaxed text-muted">{t(`home.${s.body}`)}</p>
                </DoubleFrame>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="shelves-h" className="grid gap-8 md:grid-cols-[1fr_1.4fr] md:gap-12">
          <div>
            <h2 id="shelves-h" className="font-display text-display-md text-balance">
              {t('home.shelvesTitle')}
            </h2>
            <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-muted">{t('home.shelvesBody')}</p>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {SHELVES.map((s) => (
              <li key={s} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
                <span className="font-display text-2xl sm:w-64 sm:shrink-0">{t(`shelf.${s}`)}</span>
                <span className="text-sm text-muted">{t(`home.${s}Body`)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="tiers-h">
          <h2 id="tiers-h" className="font-display text-display-md">
            {t('home.tiersTitle')}
          </h2>
          <ul className="mt-6 grid gap-2 sm:grid-cols-5">
            {LADDER.map((r, i) => (
              <li
                key={r.range}
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 sm:flex-col sm:items-start sm:justify-start sm:py-4"
              >
                <span className="font-mono text-xs text-subtle">{r.range}</span>
                <span className="text-right text-sm font-medium sm:text-left">
                  {t(tierLabelKey(r.score, 'bestie'))}
                  {i === 0 && <span className="block text-xs font-normal text-subtle">{t(tierLabelKey(r.score, 'partner'))}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-4 rounded-frame border border-line p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8">
          <MotifSprite motif="ghost" className="w-16 shrink-0" />
          <div>
            <h2 className="font-display text-display-sm">{t('home.privacyTitle')}</h2>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted">{t('home.privacyBody')}</p>
          </div>
        </section>

        <section className="flex flex-col items-start gap-5">
          <h2 className="font-display text-display-md text-balance">{t('home.closingTitle')}</h2>
          <Link href="/home" className={buttonClass('blend')}>
            <ButtonLabel chevron>{t('home.start')}</ButtonLabel>
          </Link>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
