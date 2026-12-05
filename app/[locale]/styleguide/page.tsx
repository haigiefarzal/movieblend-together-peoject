import type { Metadata } from 'next';
import { useFormatter, useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { use, type ReactNode } from 'react';
import { accentStyle } from '@/components/ui/accent';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Logo } from '@/components/ui/Logo';
import { PosterCard, PosterSkeleton } from '@/components/ui/PosterCard';
import { ScoreDial } from '@/components/ui/ScoreDial';
import { TicketStub } from '@/components/ui/TicketStub';
import { Link } from '@/i18n/navigation';
import { tierLabelKey } from '@/lib/engine/tier';
import type { Relationship } from '@/lib/types';
import { DirectionScope, RelationshipFilter, SheetDemo } from './demo-client';
import { notFound } from 'next/navigation';
import { styleguideEnabled } from './gate';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'styleguide' });
  return { title: t('metaTitle'), robots: { index: false } };
}

/* Data contoh (bukan teks UI): nama orang & film buat ngisi komponen. */
const DEMO = { nameA: 'Maya', nameB: 'Leo', date: '2026-12-14', code: 'MB-7Q2K' };
const DEMO_FILMS = [
  { title: 'Parasite', year: 2019, posterPath: '/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg' },
  { title: 'Spirited Away', year: 2001, posterPath: '/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg' },
  { title: 'Interstellar', year: 2014, posterPath: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg' },
  { title: 'The Godfather', year: 1972, posterPath: '/3bhkrj58Vtu7enYsRolD1fZdja1.jpg' },
];
const DIALS: Array<{ score: number; rel: Relationship }> = [
  { score: 94, rel: 'partner' },
  { score: 94, rel: 'bestie' },
  { score: 81, rel: 'rival' },
  { score: 63, rel: 'family' },
  { score: 42, rel: 'bestie' },
  { score: 18, rel: 'partner' },
];

const LOGO_SWATCHES = ['charcoal', 'ivory', 'wordmark', 'orange', 'red', 'magenta', 'purple', 'blue', 'teal'] as const;
const LOGO_HEX: Record<(typeof LOGO_SWATCHES)[number], string> = {
  charcoal: '#212830',
  ivory: '#F0EFED',
  wordmark: '#B7BBC2',
  orange: '#ED7524',
  red: '#E9462E',
  magenta: '#A12A7B',
  purple: '#663698',
  blue: '#2C5C8B',
  teal: '#198294',
};
const ROLE_SWATCHES = [
  ['bg', '--mb-bg'],
  ['surface', '--mb-surface'],
  ['line', '--mb-line-strong'],
  ['text', '--mb-text'],
  ['muted', '--mb-muted'],
  ['subtle', '--mb-subtle'],
  ['a', '--mb-a'],
  ['b', '--mb-b'],
] as const;

function Section({ title, children, intro }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-12">
      <h2 className="font-display text-3xl">{title}</h2>
      {intro && <p className="mt-2 max-w-prose text-sm text-muted">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Swatch({ color, name, value }: { color: string; name: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="h-16 rounded-card ring-1 ring-line" style={{ background: color }} />
      <p className="mt-2 truncate text-sm">{name}</p>
      <p className="truncate font-mono text-xs text-subtle">{value}</p>
    </div>
  );
}

/** Mockup layar hasil mini, dipakai buat bandingin dua arah visual berdampingan. */
function DirectionMockup({ direction, title, note }: { direction: string; title: string; note: string }) {
  const t = useTranslations();
  return (
    <figure data-direction={direction} className="overflow-hidden rounded-card border border-line bg-bg">
      <div className="flex flex-col items-center gap-6 px-5 pt-6 pb-7">
        <Logo variant="mark" width={44} />
        <ScoreDial score={87} relationship="bestie" size={180} />
        <TicketStub
          nameA={DEMO.nameA}
          nameB={DEMO.nameB}
          score={87}
          date={DEMO.date}
          code={DEMO.code}
          label={t(tierLabelKey(87, 'bestie'))}
        />
        <div className="flex flex-wrap justify-center gap-2">
          <Chip tone="a" dot>
            {DEMO.nameA}
          </Chip>
          <Chip tone="b" dot>
            {DEMO.nameB}
          </Chip>
          <Chip tone="blend">{t('badge.inSync')}</Chip>
        </div>
        <Button variant="blend" className="w-full">
          {t('lobby.inviteToBlend')}
        </Button>
      </div>
      <figcaption className="border-t border-line px-5 py-4">
        <p className="font-display text-xl">{title}</p>
        <p className="mt-1 text-sm text-muted">{note}</p>
      </figcaption>
    </figure>
  );
}

export default function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  if (!styleguideEnabled()) notFound(); // lab mati di produksi (gate.ts)
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations();
  const s = useTranslations('styleguide');
  const format = useFormatter();
  const sampleDate = format.dateTime(new Date(DEMO.date), { dateStyle: 'medium', timeZone: 'UTC' });

  return (
    <DirectionScope>
      <main className="mx-auto max-w-5xl px-5 pb-24">
        <header className="flex flex-col gap-6 py-14">
          <Logo width={200} priority />
          <div>
            <p className="mb-label">{s('eyebrow')}</p>
            <h1 className="mt-2 font-display text-display-lg">{s('title')}</h1>
            <p className="mt-4 max-w-prose text-muted">{s('intro')}</p>
          </div>
        </header>

        <Section title={s('directions.title')} intro={s('directions.body')}>
          <div className="grid gap-5 md:grid-cols-2">
            <DirectionMockup direction="premiere" title={s('directions.premiere')} note={s('directions.premiereNote')} />
            <DirectionMockup direction="boxoffice" title={s('directions.boxoffice')} note={s('directions.boxofficeNote')} />
          </div>
        </Section>

        <Section title={s('colors.title')}>
          <p className="mb-label">{s('colors.logo')}</p>
          <div className="mt-3 grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
            {LOGO_SWATCHES.map((k) => (
              <Swatch key={k} color={LOGO_HEX[k]} name={k} value={LOGO_HEX[k]} />
            ))}
          </div>
          <p className="mt-8 mb-label">{s('colors.roles')}</p>
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {ROLE_SWATCHES.map(([k, v]) => (
              <Swatch key={k} color={`var(${v})`} name={s(`colors.${k}`)} value={v} />
            ))}
          </div>
        </Section>

        <Section title={s('blend.title')} intro={s('blend.body')}>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <div className="h-14 rounded-card mb-blend-bg" />
              <p className="mt-2 text-sm text-muted">{s('blend.default')}</p>
            </div>
            <div style={accentStyle('#E8C35A', '#5B7CFA')}>
              <div className="h-14 rounded-card mb-blend-bg" />
              <p className="mt-2 text-sm text-muted">
                {s('blend.custom')} <span className="font-mono text-xs text-subtle">#E8C35A → #5B7CFA</span>
              </p>
            </div>
          </div>
        </Section>

        <Section title={s('type.title')}>
          <div className="space-y-8">
            <div>
              <p className="mb-label">{s('type.display')}</p>
              <p className="mt-2 font-display text-display-xl tabular-nums">87</p>
              <p className="font-display text-display-md">{s('type.sampleDisplay')}</p>
            </div>
            <div>
              <p className="mb-label">{s('type.sans')}</p>
              <p className="mt-2 max-w-prose text-lg">{s('type.sampleSans')}</p>
            </div>
            <div>
              <p className="mb-label">{s('type.mono')}</p>
              <p className="mt-2 font-mono text-sm tracking-wide uppercase">
                {s('type.sampleMono', { seat: 87, date: sampleDate })}
              </p>
            </div>
          </div>
        </Section>

        <Section title={s('components')}>
          <div className="space-y-14">
            <div>
              <h3 className="mb-label">{s('chips')}</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                <Chip>{t('shelf.comingSoon')}</Chip>
                <Chip tone="a" dot>
                  {DEMO.nameA}
                </Chip>
                <Chip tone="b" dot>
                  {DEMO.nameB}
                </Chip>
                <Chip tone="blend">{t('badge.telepathy')}</Chip>
                <Chip>{t('confidence.high')}</Chip>
              </div>
              <div className="mt-4">
                <RelationshipFilter />
              </div>
            </div>

            <div>
              <h3 className="mb-label">{s('buttons')}</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="blend">{t('lobby.inviteToBlend')}</Button>
                <Button>{t('share.share')}</Button>
                <Button variant="secondary">{t('share.download')}</Button>
                <Button variant="ghost">{t('lobby.viewProfile')}</Button>
              </div>
            </div>

            <div>
              <h3 className="mb-label">{s('posters')}</h3>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
                {DEMO_FILMS.map((f, i) => (
                  <PosterCard
                    key={f.title}
                    title={f.title}
                    year={f.year}
                    posterPath={f.posterPath}
                    why={i === 0 ? t('recWhy.safePick') : i === 1 ? t('recWhy.sharedGenre', { genre: 'Animation' }) : undefined}
                    meta={i < 2 ? <Chip>{t('shelf.watchTogether')}</Chip> : undefined}
                  />
                ))}
                <PosterSkeleton label={s('postersLoading')} />
              </div>
            </div>

            <div>
              <h3 className="mb-label">{s('ticketTitle')}</h3>
              <div className="mt-4 flex flex-col gap-4">
                <TicketStub
                  nameA={DEMO.nameA}
                  nameB={DEMO.nameB}
                  score={92.6}
                  date={DEMO.date}
                  code={DEMO.code}
                  label={t(tierLabelKey(92.6, 'partner'))}
                />
                <div style={accentStyle('#E8C35A', '#5B7CFA')}>
                  <TicketStub nameA={DEMO.nameA} nameB={DEMO.nameB} score={58} date={DEMO.date} />
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-label">{s('dial.title')}</h3>
              <p className="mt-2 max-w-prose text-sm text-muted">{s('dial.body')}</p>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3">
                {DIALS.map((d) => (
                  <div key={`${d.score}-${d.rel}`} className="flex flex-col items-center gap-2">
                    <ScoreDial score={d.score} relationship={d.rel} size={150} />
                    <Chip>{t(`relationship.${d.rel}`)}</Chip>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-label">{s('sheet.title')}</h3>
              <p className="mt-2 max-w-prose text-sm text-muted">{s('sheet.body')}</p>
              <div className="mt-4">
                <SheetDemo title={t('lobby.inviteToBlend')} body={s('sheet.body')} />
              </div>
            </div>
          </div>
        </Section>

        <Section title={s('motion.title')} intro={s('motion.body')}>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/styleguide/character" className="text-sm underline underline-offset-4">
              {s('characterLink')}
            </Link>
            <Link href="/styleguide/reveal" className="text-sm underline underline-offset-4">
              {s('revealLink')}
            </Link>
          </div>
        </Section>
      </main>
    </DirectionScope>
  );
}
