'use client';

import { useLocale } from 'next-intl';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { BlendView } from '@/lib/blend/view';
import type { Shelves } from '@/lib/types';
import type { ShareFormat } from '@/lib/share/render/formats';
import { nextPollDelay, versionGate } from './poll';
import { withPosters } from './shelves';

/**
 * Data hidup halaman hasil (B4): 4 rak (diambil client dari GET /api/blends/<id>, karena rak bisa belum jadi pas
 * halaman dibuka) + pilihan share. Dipakai bareng sama rak, cerita, dan panel share.
 *
 * - `loading`: permintaan pertama jalan (skeleton).
 * - `pending`: server bilang rak lagi dihitung → coba lagi 8 / 15 / 30 detik.
 * - `stalled`: tiga kali masih belum jadi → berhenti, tombol "Coba lagi".
 * - `error`: gagal ngambil (jaringan, 429, 5xx) → tombol "Coba lagi".
 *
 * Share: polling boleh nyegerin status partner, TAPI jawaban yang permintaannya mulai sebelum perubahan share terakhir
 * di panel (mulai simpan / hasil simpan) dibuang. Tanpa ini, snapshot lama bisa nimpa "sembunyikan nama" yang baru
 * disimpan, dan simpanan berikutnya (yang ngirim objek `yours` penuh) bakal ngebalikin pilihan itu di server.
 */
export type LiveStatus = 'loading' | 'ready' | 'pending' | 'stalled' | 'error';
export type ShareState = BlendView['share'];

interface BlendLiveValue {
  blendId: string;
  status: LiveStatus;
  shelves: Shelves | null;
  share: ShareState;
  /** Hasil simpan dari server (atau fixture). */
  setShare: (share: ShareState) => void;
  /** Panggil pas mulai nyimpen share: jawaban polling yang lebih tua dari ini nggak dipakai. */
  beginShareSave: () => void;
  retry: () => void;
  /** Minta panel share kebuka di format tertentu (dari cerita: "Bagikan cerita ini"). `n` naik tiap diminta. */
  shareRequest: { format: ShareFormat; n: number } | null;
  requestShare: (format: ShareFormat) => void;
}

const Ctx = createContext<BlendLiveValue | null>(null);

export function useBlendLive(): BlendLiveValue {
  const v = use(Ctx);
  if (!v) throw new Error('useBlendLive di luar <BlendLive>');
  return v;
}

export function BlendLive({
  blendId,
  initialShare,
  fixture,
  children,
}: {
  blendId: string;
  initialShare: ShareState;
  /** Buat /styleguide/views (tanpa Supabase): data rak tetap, nggak ada fetch. */
  fixture?: { status: LiveStatus; shelves: Shelves | null };
  children: ReactNode;
}) {
  const locale = useLocale();
  const [status, setStatus] = useState<LiveStatus>(fixture?.status ?? 'loading');
  const [shelves, setShelves] = useState<Shelves | null>(fixture?.shelves ? withPosters(fixture.shelves) : null);
  const [share, setShareState] = useState<ShareState>(initialShare);
  /** Naik tiap share diubah dari panel; jawaban polling cuma dipakai kalau belum ada perubahan sejak fetch mulai. */
  const [shareGate] = useState(versionGate);
  const [run, setRun] = useState(0);
  const [shareRequest, setShareRequest] = useState<BlendLiveValue['shareRequest']>(null);
  const live = !fixture;
  const attempt = useRef(0);

  useEffect(() => {
    if (!live) return;
    const ctrl = new AbortController();
    let timer: number | undefined;

    const load = async () => {
      const stamp = shareGate.stamp();
      try {
        const res = await fetch(`/api/blends/${encodeURIComponent(blendId)}?locale=${encodeURIComponent(locale)}`, {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const view = (await res.json()) as BlendView;
        setShelves(withPosters(view.result.shelves));
        if (shareGate.fresh(stamp)) setShareState(view.share);
        if (!view.shelvesPending) {
          setStatus('ready');
          return;
        }
        const delay = nextPollDelay(attempt.current);
        attempt.current += 1;
        if (delay === null) {
          setStatus('stalled');
          return;
        }
        setStatus('pending');
        timer = window.setTimeout(load, delay);
      } catch {
        if (!ctrl.signal.aborted) setStatus('error');
      }
    };

    // Mulai dari callback (bukan langsung setState di badan effect).
    timer = window.setTimeout(load, 0);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [blendId, locale, live, run, shareGate]);

  const retry = useCallback(() => {
    attempt.current = 0;
    setStatus('loading');
    setRun((r) => r + 1);
  }, []);

  const setShare = useCallback(
    (next: ShareState) => {
      shareGate.bump();
      setShareState(next);
    },
    [shareGate],
  );

  const beginShareSave = shareGate.bump;

  const requestShare = useCallback((format: ShareFormat) => {
    setShareRequest((prev) => ({ format, n: (prev?.n ?? 0) + 1 }));
  }, []);

  return (
    <Ctx value={{ blendId, status, shelves, share, setShare, beginShareSave, retry, shareRequest, requestShare }}>{children}</Ctx>
  );
}
