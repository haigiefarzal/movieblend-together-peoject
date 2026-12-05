'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { Chip } from '@/components/ui/Chip';
import { FormStatus } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { useRouter } from '@/i18n/navigation';
import { ImportRequestError, importZip, type ImportStage, type ImportSummary } from '@/lib/import/client';
import { itemKey } from '@/components/identity/item-key';

const DATA_SETTINGS = 'https://letterboxd.com/settings/data/';
/** Bobot tiap tahap di bar progres (parse cepat, cocokin TMDB paling lama). */
const SPAN: Record<ImportStage, [number, number]> = { parsing: [0, 0.08], matching: [0.08, 0.8], saving: [0.8, 1], done: [1, 1] };

type State =
  | { kind: 'saved' }
  | { kind: 'idle' }
  | { kind: 'busy'; stage: ImportStage; ratio: number }
  | { kind: 'done'; summary: ImportSummary }
  | { kind: 'error'; message: string };

function isZip(file: File) {
  return /\.zip$/i.test(file.name) || /zip/.test(file.type);
}

/**
 * Langkah 3 onboarding (opsional): export ZIP Letterboxd diurai DI BROWSER (`importZip` dari A). Ke server cuma
 * judul+tahun lalu tmdbId+rating+tanggal+like. Bar progres per tahap, hasil: jumlah film, % cocok, serial TV dipisah,
 * "belum pasti cocok", item yang kebuka.
 * Kalau riwayat ZIP udah kesimpan di akun (`saved`), yang tampil ringkasannya dulu; upload ulang cuma kalau mau update.
 */
export function ZipStep({
  saved,
  onImported,
}: {
  saved?: { films: number; importedAt: string | null };
  onImported?: () => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>(saved && saved.films > 0 ? { kind: 'saved' } : { kind: 'idle' });
  const [over, setOver] = useState(false);

  // Hasil import ngeganti kotak pilih file (dan sebaliknya): fokus ikut pindah.
  const [resultRef, focusResult] = useFocusTarget<HTMLParagraphElement>();
  const [pickRef, focusPick] = useFocusTarget<HTMLInputElement>();

  async function run(file: File | undefined) {
    if (!file) return;
    if (!isZip(file)) return setState({ kind: 'error', message: t('start.zipWrongType') });
    setState({ kind: 'busy', stage: 'parsing', ratio: 0 });
    try {
      const summary = await importZip(file, {
        onProgress: (stage, done, total) => {
          const [from, to] = SPAN[stage];
          setState({ kind: 'busy', stage, ratio: from + (to - from) * (total ? done / total : 1) });
        },
      });
      focusResult();
      setState({ kind: 'done', summary });
      router.refresh();
      onImported?.();
    } catch (e) {
      setState({ kind: 'error', message: e instanceof ImportRequestError ? t(errorKey(e.code)) : t('start.zipBadFile') });
    } finally {
      if (input.current) input.current.value = '';
    }
  }

  const busy = state.kind === 'busy';

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-prose text-sm leading-relaxed text-muted">{t('start.zipBody')}</p>
      <p className="max-w-prose text-sm leading-relaxed">
        {t('start.zipHow')}{' '}
        <a href={DATA_SETTINGS} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:decoration-text">
          {t('start.zipHowLink')}
          <span className="sr-only"> {t('common.opensNewTab')}</span>
        </a>
      </p>

      {state.kind === 'saved' && saved ? (
        <div className="flex flex-col gap-3 rounded-glass border border-line-strong bg-surface-2 p-5" role="status">
          <p className="font-moment text-4xl leading-none tracking-tight">{t('start.zipStored', { count: saved.films })}</p>
          <p className="text-sm leading-relaxed text-muted">
            {saved.importedAt && <>{t('start.zipStoredAt', { date: format.dateTime(new Date(saved.importedAt), { dateStyle: 'medium' }) })} </>}
            {t('start.zipStoredBody')}
          </p>
          <button
            type="button"
            onClick={() => {
              focusPick();
              setState({ kind: 'idle' });
            }}
            className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline"
          >
            {t('start.zipUpdate')}
          </button>
        </div>
      ) : state.kind === 'done' ? (
        <ZipResult
          headingRef={resultRef}
          summary={state.summary}
          percent={format.number(state.summary.matchRate, { style: 'percent' })}
          onAgain={() => {
            focusPick();
            setState({ kind: 'idle' });
          }}
        />
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!busy) void run(e.dataTransfer.files[0]);
          }}
          className={cx(
            'relative flex min-h-36 flex-col items-center justify-center gap-2 rounded-glass border border-dashed px-5 py-6 text-center transition-colors',
            busy ? 'cursor-progress border-line' : 'cursor-pointer border-line-strong hover:border-text',
            over && 'border-text bg-surface-2',
            'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text',
          )}
        >
          <input
            ref={(el) => {
              input.current = el;
              pickRef(el);
            }}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            disabled={busy}
            onChange={(e) => void run(e.target.files?.[0])}
            className="sr-only"
          />
          {busy ? (
            <div className="flex w-full max-w-sm flex-col gap-3" role="status" aria-live="polite">
              <span className="text-sm">{t(`start.stage_${state.stage}`)}</span>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(state.ratio * 100)}
                aria-label={t(`start.stage_${state.stage}`)}
                className="h-3 w-full overflow-hidden rounded-[3px] border border-line-strong bg-bg p-[2px]"
              >
                <div className="mb-blend-bg h-full rounded-[1px] transition-[width] duration-300" style={{ width: `${Math.max(4, state.ratio * 100)}%` }} />
              </div>
              <span className="font-mono text-xs text-muted">{format.number(state.ratio, { style: 'percent' })}</span>
            </div>
          ) : (
            <>
              <span className="text-base font-medium">{t('start.zipPick')}</span>
              <span className="text-sm text-muted">{t('start.zipDrop')}</span>
            </>
          )}
        </label>
      )}

      {state.kind === 'error' && <FormStatus tone="error">{state.message}</FormStatus>}
      <p className="flex max-w-prose gap-2.5 text-xs leading-relaxed text-muted">
        <span aria-hidden className="mt-1 size-2 shrink-0 rounded-[1px] bg-accent-b" />
        {t('start.zipPrivacy')}
      </p>
    </div>
  );
}

function ZipResult({
  summary,
  percent,
  onAgain,
  headingRef,
}: {
  summary: ImportSummary;
  percent: string;
  onAgain: () => void;
  headingRef: (el: HTMLParagraphElement | null) => void;
}) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-4 rounded-glass border border-line-strong bg-surface-2 p-5" role="status">
      <p ref={headingRef} tabIndex={-1} className="font-moment text-4xl leading-none tracking-tight">{t('start.zipSaved', { count: summary.saved })}</p>
      <p className="text-sm text-muted">{t('start.zipRate', { percent })}</p>
      <p className="text-sm text-muted">{t('start.zipStoredBody')}</p>
      {summary.unlocked.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t('start.zipUnlocked')}</p>
          <ul className="flex flex-wrap gap-2">
            {summary.unlocked.map((slug) => (
              <li key={slug}>
                <Chip tone="blend">{t(itemKey(slug))}</Chip>
              </li>
            ))}
          </ul>
        </div>
      )}
      {summary.tv.length > 0 && <FilmList title={t('start.zipTv', { count: summary.tv.length })} films={summary.tv} />}
      {summary.needsReview.length > 0 && <FilmList title={t('start.zipReview', { count: summary.needsReview.length })} films={summary.needsReview} />}
      <button type="button" onClick={onAgain} className="min-h-11 w-fit text-sm text-muted underline-offset-4 hover:text-text hover:underline">
        {t('start.zipAgain')}
      </button>
    </div>
  );
}

function FilmList({ title, films }: { title: string; films: { name: string; year: number | null }[] }) {
  return (
    <details className="group rounded-control border border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm">
        {title}
        <span aria-hidden className="text-muted transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <ul className="max-h-56 overflow-y-auto border-t border-line px-4 py-2 text-sm text-muted">
        {films.map((f, i) => (
          <li key={`${f.name}-${i}`} className="py-1">
            {f.name}
            {f.year ? <span className="ml-2 font-mono text-xs text-subtle">{f.year}</span> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}
