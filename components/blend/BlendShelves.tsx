'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { MotifSprite } from '@/components/ui/MotifSprite';
import type { Motif } from '@/lib/share/templates/sprites';
import type { Rec, ShelfKey } from '@/lib/types';
import { useBlendLive } from './BlendLive';
import { RecCard, RecCardSkeleton } from './RecCard';
import { Scroller, SHELF_ITEM } from './Scroller';
import { SeenTogether } from './SeenTogether';
import { other, type Viewer } from './text';

export const SHELF_ORDER: readonly ShelfKey[] = ['watchTogether', 'oneHasSeen', 'comingSoon', 'seenTogether'];
const EMPTY_MOTIF: Record<ShelfKey, Motif> = { watchTogether: 'popcorn', oneHasSeen: 'heart', comingSoon: 'hourglass', seenTogether: 'camera' };
export const shelfAnchor = (key: ShelfKey) => `shelf-${key}`;

/**
 * Empat rak rekomendasi (docs/recs.md), selalu tampil berapa pun skornya. Data dari <BlendLive>: skeleton pas loading
 * atau rak lagi dihitung, pesan + "Coba lagi" kalau macet, empty state per rak kalau memang kosong.
 */
export function BlendShelves({ viewer }: { viewer: Viewer }) {
  const t = useTranslations();
  const { status, shelves, retry } = useBlendLive();
  const waiting = status === 'loading' || status === 'pending';
  const stuck = status === 'stalled' || status === 'error';

  return (
    <div className="flex flex-col gap-12">
      <nav aria-label={t('shelves.jump')} className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {SHELF_ORDER.map((key) => (
            <li key={key}>
              <a
                href={`#${shelfAnchor(key)}`}
                className="inline-flex h-11 items-center rounded-chip border border-line-strong px-4 text-sm whitespace-nowrap text-muted transition-colors hover:bg-surface hover:text-text"
              >
                {t(`shelf.${key}`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {waiting && (
        <p role="status" className="flex items-center gap-3 text-sm text-muted">
          <span aria-hidden className="mb-rv-spin mb-rv-anim inline-block size-3 bg-[conic-gradient(var(--mb-a)_0_25%,var(--mb-b)_0_50%,var(--mb-a)_0_75%,var(--mb-b)_0)]" />
          {status === 'pending' ? t('shelves.pending') : t('shelves.loading')}
        </p>
      )}
      {stuck && (
        <div role="alert" className="flex flex-col gap-3 rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-muted">{status === 'stalled' ? t('shelves.stalled') : t('shelves.error')}</p>
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-11 items-center justify-center rounded-control border border-line-strong px-5 text-sm text-text hover:bg-surface-2"
          >
            {t('common.retry')}
          </button>
        </div>
      )}

      {SHELF_ORDER.map((key) => {
        const count = shelves ? shelves[key].length : null;
        return (
          <Shelf key={key} shelf={key} count={waiting || stuck ? null : count}>
            {waiting ? (
              <SkeletonRow label={t(`shelf.${key}`)} />
            ) : stuck || !shelves ? (
              <Empty shelf={key} text={t('shelves.notReady')} />
            ) : key === 'seenTogether' ? (
              shelves.seenTogether.length ? (
                <SeenTogether items={shelves.seenTogether} viewer={viewer} />
              ) : (
                <Empty shelf={key} text={t('shelves.empty.seenTogether')} />
              )
            ) : key === 'oneHasSeen' ? (
              <OneHasSeen recs={shelves.oneHasSeen} viewer={viewer} />
            ) : shelves[key].length ? (
              <Row label={t(`shelf.${key}`)} recs={shelves[key]} shelf={key} viewer={viewer} ranked={key === 'watchTogether'} />
            ) : (
              <Empty shelf={key} text={t(`shelves.empty.${key}`)} />
            )}
          </Shelf>
        );
      })}
    </div>
  );
}

function Shelf({ shelf, count, children }: { shelf: ShelfKey; count: number | null; children: ReactNode }) {
  const t = useTranslations();
  const id = shelfAnchor(shelf);
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
      <header className="mb-4 sm:pr-28">
        <h2 id={`${id}-h`} className="font-display text-display-sm text-balance">
          {t(`shelf.${shelf}`)}
          {count ? <span className="ml-2 align-middle font-mono text-sm text-subtle tabular-nums">{count}</span> : null}
        </h2>
        <p className="mt-1.5 max-w-prose text-sm text-muted">{t(`shelves.body.${shelf}`)}</p>
      </header>
      {children}
    </section>
  );
}

function Row({ label, recs, shelf, viewer, ranked }: { label: string; recs: Rec[]; shelf: Exclude<ShelfKey, 'seenTogether'>; viewer: Viewer; ranked?: boolean }) {
  return (
    <Scroller label={label}>
      {recs.map((rec, i) => (
        <div key={rec.film.tmdbId} className={SHELF_ITEM}>
          <RecCard rec={rec} shelf={shelf} viewer={viewer} rank={ranked ? i + 1 : undefined} priority={ranked && i < 2} />
        </div>
      ))}
    </Scroller>
  );
}

/** Dua arah: buat kamu (yang dia suka, kamu belum nonton) dulu, baru buat dia. */
function OneHasSeen({ recs, viewer }: { recs: Rec[]; viewer: Viewer }) {
  const t = useTranslations();
  const partner = other(viewer.you);
  const forYou = recs.filter((r) => r.recommendedTo === viewer.you);
  const forThem = recs.filter((r) => r.recommendedTo === partner);
  if (!forYou.length && !forThem.length) return <Empty shelf="oneHasSeen" text={t('shelves.empty.oneHasSeen')} />;
  return (
    <div className="flex flex-col gap-8">
      {[
        { list: forYou, title: t('shelves.forYou', { name: viewer.names[partner] }) },
        { list: forThem, title: t('shelves.forThem', { name: viewer.names[partner] }) },
      ].map(({ list, title }) => (
        <div key={title}>
          <h3 className="mb-3 text-sm font-medium text-text">{title}</h3>
          {list.length ? (
            <Row label={title} recs={list} shelf="oneHasSeen" viewer={viewer} />
          ) : (
            <p className="text-sm text-subtle">{t('shelves.emptyDirection')}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function SkeletonRow({ label }: { label: string }) {
  return (
    <div aria-hidden data-label={label} className="-mx-4 flex gap-3 overflow-hidden px-4 pb-3 sm:-mx-6 sm:px-6">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={SHELF_ITEM}>
          <RecCardSkeleton />
        </div>
      ))}
    </div>
  );
}

function Empty({ shelf, text }: { shelf: ShelfKey; text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-card border border-dashed border-line p-5">
      <MotifSprite motif={EMPTY_MOTIF[shelf]} className="w-11 shrink-0" />
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}
