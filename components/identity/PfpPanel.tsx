'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { headshotBlob } from '@/components/character/pixel/canvas';
import { Button } from '@/components/ui/Button';
import { FormStatus } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import type { PublicLoadout } from '@/lib/profile/public';
import { shrinkPhoto } from './shrink';
import { pfpFileProblem, PFP_UPLOAD } from './wardrobe';

export interface PfpDraft {
  blob: Blob;
  url: string;
  kind: 'upload' | 'headshot';
}

/**
 * Tab PFP di Ruang Ganti (B5): upload foto sendiri ATAU "Bikin PFP dari karakter" (headshot pixel 512 px dari canvas).
 * Dua-duanya jadi draf dulu (kelihatan di panggung), baru disimpan kalau dipencet "Pakai". Server yang crop, kompres,
 * dan buang EXIF (POST /api/me/pfp); client nyaring tipe, ngecilin foto besar dulu (`shrinkPhoto`), lalu cek ukuran.
 * Object URL draf dilepas sama pemilik state (WardrobeView), karena draf tetap tampil di panggung walau tab ganti.
 */
export function PfpPanel({
  loadout,
  signatureColor,
  draft,
  onDraft,
  onSaved,
  fixture,
}: {
  loadout: PublicLoadout;
  signatureColor: string | null;
  draft: PfpDraft | null;
  onDraft: (draft: PfpDraft | null) => void;
  onSaved: (pfp: NonNullable<PublicLoadout['pfp']>) => void;
  fixture?: boolean;
}) {
  const t = useTranslations();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ tone: 'muted' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [making, setMaking] = useState(false);
  const [preparing, setPreparing] = useState(false);

  const setDraft = (blob: Blob, kind: PfpDraft['kind']) => {
    setStatus(null);
    onDraft({ blob, kind, url: URL.createObjectURL(blob) });
  };

  const fromCharacter = async () => {
    setMaking(true);
    try {
      setDraft(await headshotBlob({ ...loadout, signatureColor }), 'headshot');
    } catch {
      setStatus({ tone: 'error', text: t('error.unavailable') });
    } finally {
      setMaking(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (pfpFileProblem({ type: file.type, size: 0 }) === 'not_image') {
      setStatus({ tone: 'error', text: t('error.not_image') });
      return;
    }
    // Foto besar dikecilin dulu di browser (batas body fungsi 4,5 MB). Gagal decode = pakai file asli, server yang nilai.
    let blob: Blob = file;
    if (file.size > PFP_UPLOAD.shrinkAbove) {
      setPreparing(true);
      setStatus({ tone: 'muted', text: t('wardrobe.pfp.preparing') });
      try {
        blob = await shrinkPhoto(file, PFP_UPLOAD.maxSide);
      } catch {
        blob = file;
      } finally {
        setPreparing(false);
      }
    }
    if (pfpFileProblem({ type: blob.type || file.type, size: blob.size }) === 'too_large') {
      setStatus({ tone: 'error', text: t('wardrobe.pfp.tooLarge') });
      return;
    }
    setDraft(blob, 'upload');
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setStatus(null);
    if (fixture) {
      onSaved({ kind: draft.kind, url: URL.createObjectURL(draft.blob) });
      onDraft(null);
      setStatus({ tone: 'muted', text: t('wardrobe.pfp.saved') });
      setSaving(false);
      return;
    }
    const form = new FormData();
    form.set('file', draft.blob, draft.kind === 'headshot' ? 'headshot.png' : 'photo');
    form.set('kind', draft.kind);
    const res = await api<{ pfp: NonNullable<PublicLoadout['pfp']> }>('/api/me/pfp', { body: form });
    setSaving(false);
    if (!res.ok) {
      setStatus({ tone: 'error', text: t(errorKey(res.code)) });
      return;
    }
    onSaved(res.data.pfp);
    onDraft(null);
    setStatus({ tone: 'muted', text: t('wardrobe.pfp.saved') });
  };

  const current = loadout.pfp ? t(`wardrobe.pfp.kind.${loadout.pfp.kind}`) : t('wardrobe.pfp.kind.auto');

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="font-display text-xl text-ivory">{t('wardrobe.pfp.title')}</h3>
        <p className="mt-1.5 max-w-md text-sm text-muted">{t('wardrobe.pfp.body')}</p>
        <p className="mt-3 text-xs text-subtle">{t('wardrobe.pfp.current', { kind: current })}</p>
      </div>

      {draft ? (
        <div className="flex flex-col gap-4 rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- object URL draf lokal */}
          <img src={draft.url} alt={t('wardrobe.pfp.draftAlt')} className={cx('size-24 shrink-0 rounded-full object-cover ring-1 ring-line', draft.kind === 'headshot' && 'mb-pixelated')} />
          <div className="flex flex-1 flex-col gap-3">
            <div>
              <p className="text-sm font-medium">{t('wardrobe.pfp.draftTitle')}</p>
              <p className="mt-1 text-xs text-muted">{t(draft.kind === 'upload' ? 'wardrobe.pfp.draftUpload' : 'wardrobe.pfp.draftHeadshot')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={save} disabled={saving}>
                {saving ? t('wardrobe.pfp.saving') : t('wardrobe.pfp.use')}
              </Button>
              <Button variant="ghost" onClick={() => onDraft(null)} disabled={saving}>
                {t('wardrobe.pfp.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={fromCharacter}
            disabled={making}
            className="flex min-h-24 flex-col items-start justify-between gap-3 rounded-card border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text disabled:opacity-60"
          >
            <span className="text-sm font-medium">{t('identity.makePfpFromCharacter')}</span>
            <span className="text-xs text-muted">{t('wardrobe.pfp.fromCharacterHelp')}</span>
          </button>
          <div className="relative flex min-h-24 flex-col items-start justify-between gap-3 rounded-card border border-line bg-surface p-4 transition-colors focus-within:ring-2 focus-within:ring-text hover:border-line-strong">
            <label htmlFor={inputId} className="cursor-pointer text-sm font-medium after:absolute after:inset-0 after:content-['']">
              {t('wardrobe.pfp.upload')}
            </label>
            <span className="text-xs text-muted">{t('wardrobe.pfp.uploadHelp')}</span>
            <input
              ref={input}
              id={inputId}
              type="file"
              accept={PFP_UPLOAD.types.join(',')}
              className="sr-only"
              disabled={preparing}
              onChange={(e) => void onFile(e.currentTarget.files?.[0])}
            />
          </div>
        </div>
      )}

      <div aria-live="polite" className="min-h-5">
        {status && <FormStatus tone={status.tone}>{status.text}</FormStatus>}
      </div>
      <p className="text-xs text-subtle">{t('wardrobe.pfp.privacy')}</p>
    </div>
  );
}
