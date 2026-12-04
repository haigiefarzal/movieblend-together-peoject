'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { buttonClass } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { cx } from '@/components/ui/cx';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { SHARE_FORMATS, type ShareFormat } from '@/lib/share/render/formats';
import { useBlendLive, type ShareState } from './BlendLive';
import { shareStatus } from './share-status';

export const SHARE_TITLE_ID = 'share-title';
const FORMATS = Object.keys(SHARE_FORMATS) as ShareFormat[];

/**
 * Panel share halaman hasil (B4): pilih format kartu, lihat preview, Bagikan (file PNG lewat `navigator.share`,
 * cadangannya unduh), Unduh 2×, dan link publik yang butuh persetujuan DUA anggota (docs/share.md).
 * Kartu nggak pernah bawa rating. Preview & file diambil sebagai blob (respons anggota `no-store`), jadi ganti
 * "sembunyikan nama" langsung kelihatan.
 */
export function SharePanel({ partnerName, fixture = false }: { partnerName: string; fixture?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const { blendId, share, setShare, beginShareSave, shareRequest } = useBlendLive();
  const [format, setFormat] = useState<ShareFormat>('story');
  const [preview, setPreview] = useState<{ key: string; url: string; blob: Blob } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<'share' | 'download' | 'settings' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previewKey = `${format}-${share.hideUsernames ? 'h' : 'n'}`;
  const cardUrl = (f: ShareFormat, scale: 1 | 2) =>
    `/api/share/${encodeURIComponent(blendId)}/${f}?locale=${encodeURIComponent(locale)}${scale === 2 ? '&scale=2' : ''}`;

  useEffect(() => {
    const id = window.setTimeout(() => setOrigin(window.location.origin), 0);
    return () => window.clearTimeout(id);
  }, []);

  // Dari cerita: "Bagikan cerita ini" → format story + fokus ke panel.
  useEffect(() => {
    if (!shareRequest) return;
    const id = window.setTimeout(() => {
      setFormat(shareRequest.format);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      headingRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      headingRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(id);
  }, [shareRequest]);

  // Preview (scale 1) per format + pilihan nama. Object URL cuma dilepas pas DIGANTI preview baru (atau panel ditutup),
  // jadi `preview` di state nggak pernah nunjuk URL yang udah dicabut (ganti format bolak-balik sebelum fetch kelar).
  useEffect(() => {
    if (fixture) return;
    const ctrl = new AbortController();
    const id = window.setTimeout(async () => {
      setFailed(null);
      try {
        const res = await fetch(cardUrl(format, 1), { cache: 'no-store', credentials: 'same-origin', signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        if (ctrl.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        setPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return { key: previewKey, url, blob };
        });
      } catch {
        if (!ctrl.signal.aborted) setFailed(previewKey);
      }
    }, 0);
    return () => {
      window.clearTimeout(id);
      ctrl.abort();
    };
    // cardUrl cuma turunan blendId/locale/format.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, blendId, locale, fixture]);

  // URL preview terakhir dilepas pas panel dilepas.
  const previewUrl = useRef<string | null>(null);
  useEffect(() => {
    previewUrl.current = preview?.url ?? null;
  }, [preview]);
  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  const ready = preview?.key === previewKey ? preview : null;
  const { width, height } = SHARE_FORMATS[format];

  const shareCard = async () => {
    if (!ready) return;
    setNote(null);
    const file = new File([ready.blob], `movieblend-${format}.png`, { type: 'image/png' });
    // Pakai blob preview (sudah 1080 px, pas buat story/feed) biar `navigator.share` masih di dalam ketukan pengguna.
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        setBusy('share');
        await navigator.share({ files: [file], title: t('sharePanel.shareTitle') });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setNote(t('sharePanel.shareFailed'));
      } finally {
        setBusy(null);
      }
      return;
    }
    saveBlob(ready.blob, file.name);
    setNote(t('sharePanel.downloadedInstead'));
  };

  const download = async () => {
    setNote(null);
    setBusy('download');
    try {
      const res = await fetch(cardUrl(format, 2), { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error(String(res.status));
      saveBlob(await res.blob(), `movieblend-${format}@2x.png`);
    } catch {
      setNote(t('sharePanel.downloadFailed'));
    } finally {
      setBusy(null);
    }
  };

  const save = async (next: ShareState['yours']) => {
    setNote(null);
    setBusy('settings');
    // Jawaban polling yang mulai sebelum ini dibuang (BlendLive), biar nggak nimpa pilihan yang lagi disimpan.
    beginShareSave();
    if (fixture) {
      setShare({ ...share, yours: next, public: next.public && share.partnerPublic, hideUsernames: next.hideUsernames });
      setBusy(null);
      return;
    }
    const res = await api<{ share: ShareState }>(`/api/blends/${encodeURIComponent(blendId)}/share`, { body: next });
    setBusy(null);
    if (res.ok) setShare(res.data.share);
    else setNote(t(errorKey(res.code)));
  };

  const status = shareStatus(share);
  const publicUrl = origin ? `${origin}/${locale}/b/${blendId}` : '';

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 id={SHARE_TITLE_ID} ref={headingRef} tabIndex={-1} className="scroll-mt-24 font-display text-display-sm outline-none">
          {t('sharePanel.title')}
        </h2>
        <p className="mt-1.5 max-w-prose text-sm text-muted">{t('sharePanel.body')}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start">
        <div className="flex flex-col gap-3">
          {/* Radio asli: satu tab stop, panah keyboard ganti format, nama grup dari legend. */}
          <fieldset>
            <legend className="sr-only">{t('sharePanel.format')}</legend>
            <div className="grid grid-cols-4 gap-1 rounded-control border border-line p-1">
              {FORMATS.map((f) => (
                <label key={f} className="relative flex">
                  <input
                    type="radio"
                    name={`${blendId}-share-format`}
                    value={f}
                    checked={f === format}
                    onChange={() => setFormat(f)}
                    className="peer sr-only"
                  />
                  <span
                    className={cx(
                      'grid h-11 w-full cursor-pointer place-items-center rounded-[8px] text-sm transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-text peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg',
                      f === format ? 'bg-text text-bg' : 'text-muted hover:bg-surface hover:text-text',
                    )}
                  >
                    {t(`sharePanel.formats.${f}`)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <figure className="mx-auto w-full max-w-sm md:max-w-none">
            <div
              className="relative mx-auto w-full overflow-hidden rounded-card border border-line bg-surface"
              style={{ aspectRatio: `${width} / ${height}`, maxHeight: '70dvh', maxWidth: `calc(70dvh * ${width / height})` }}
            >
              {fixture ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <MotifSprite motif="popcorn" className="w-12" />
                  <p className="text-sm text-muted">{t('sharePanel.previewFixture')}</p>
                </div>
              ) : ready ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob: URL dari kartu yang baru dirender
                <img src={ready.url} alt={t('sharePanel.previewAlt', { format: t(`sharePanel.formats.${format}`) })} className="absolute inset-0 size-full object-cover" />
              ) : failed === previewKey ? (
                <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">{t('sharePanel.previewFailed')}</p>
              ) : (
                <div
                  role="status"
                  aria-label={t('common.loading')}
                  className="absolute inset-0 animate-[mb-shimmer_1.6s_var(--mb-ease-dolly)_infinite] bg-[linear-gradient(100deg,transparent_30%,rgb(240_239_237/0.06)_50%,transparent_70%)] bg-[length:200%_100%]"
                />
              )}
            </div>
            <figcaption className="mt-2 text-center font-mono text-xs text-subtle">
              {width} × {height}
            </figcaption>
          </figure>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={shareCard} disabled={!ready || busy !== null} className={buttonClass('blend')}>
              {busy === 'share' ? t('common.loading') : t('share.share')}
            </button>
            <button type="button" onClick={download} disabled={busy !== null || fixture} className={buttonClass('secondary')}>
              {busy === 'download' ? t('sharePanel.preparing') : t('share.download')}
            </button>
          </div>
          {note && (
            <p role="status" className="text-sm text-muted">
              {note}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5">
          <h3 className="text-base font-medium">{t('sharePanel.publicTitle')}</h3>
          <Toggle
            checked={share.yours.public}
            disabled={busy === 'settings'}
            label={t('sharePanel.publicToggle')}
            hint={t('sharePanel.publicHint')}
            onChange={(v) => save({ ...share.yours, public: v })}
          />
          <p
            role="status"
            className={cx(
              'rounded-control border px-3 py-2.5 text-sm',
              status === 'public' ? 'border-accent-b/60 text-text' : 'border-line text-muted',
            )}
          >
            {t(`sharePanel.status.${status}`, { name: partnerName })}
          </p>
          {status === 'public' && publicUrl && (
            <CopyButton value={publicUrl} label={t('common.copyLink')} doneLabel={t('common.linkCopied')} className="self-start" />
          )}
          <div className="border-t border-line pt-4">
            <Toggle
              checked={share.yours.hideUsernames}
              disabled={busy === 'settings'}
              label={t('sharePanel.hideNames')}
              hint={share.hideUsernames && !share.yours.hideUsernames ? t('sharePanel.hideNamesPartner', { name: partnerName }) : t('sharePanel.hideNamesHint')}
              onChange={(v) => save({ ...share.yours, hideUsernames: v })}
            />
          </div>
          <p className="text-xs text-subtle">{t('sharePanel.neverRatings')}</p>
        </div>
      </div>
    </div>
  );
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Saklar (role switch) dengan label + keterangan. Target sentuh 44 px. */
function Toggle({
  checked,
  disabled,
  label,
  hint,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  hint?: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-text">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      </span>
      <span className="relative inline-flex h-11 w-14 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 cursor-pointer opacity-0"
        />
        <span
          aria-hidden
          className={cx(
            'pointer-events-none flex h-7 w-12 items-center rounded-[6px] border p-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-text peer-disabled:opacity-50',
            checked ? 'justify-end border-transparent mb-blend-bg' : 'justify-start border-line-strong bg-surface-2',
          )}
        >
          <span className={cx('size-5 rounded-[4px]', checked ? 'bg-ivory' : 'bg-muted')} />
        </span>
      </span>
    </label>
  );
}
