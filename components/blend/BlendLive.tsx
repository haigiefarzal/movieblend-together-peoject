'use client';

import { useLocale } from 'next-intl';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { BlendView } from '@/lib/blend/view';
import type { Shelves } from '@/lib/types';
import type { ShareFormat } from '@/lib/share/render/formats';
import { nextPollDelay } from './poll';

/**
 * Data hidup halaman hasil (B4): 4 rak (diambil client dari GET /api/blends/<id>, karena rak bisa belum jadi pas
 * halaman dibuka) + pilihan share. Dipakai bareng sama rak, cerita, dan panel share.
 *
 * - `loading`: permintaan pertama jalan (skeleton).
 * - `pending`: server bilang rak lagi dihitung → coba lagi 8 / 15 / 30 detik.
 * - `stalled`: tiga kali masih belum jadi → berhenti, tombol "Coba lagi".
 * - `error`: gagal ngambil (jaringan, 429, 5xx) → tombol "Coba lagi".
 */
export type LiveStatus = 'loading' | 'ready' | 'pending' | 'stalled' | 'error';
export type ShareState = BlendView['share'];

interface BlendLiveValue {
  blendId: string;
  status: LiveStatus;
  shelves: Shelves | null;
  share: ShareState;
  setShare: (share: ShareState) => void;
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
  const [shelves, setShelves] = useState<Shelves | null>(fixture?.shelves ?? null);
  const [share, setShare] = useState<ShareState>(initialShare);
  const [run, setRun] = useState(0);
  const [shareRequest, setShareRequest] = useState<BlendLiveValue['shareRequest']>(null);
  const live = !fixture;
  const attempt = useRef(0);

  useEffect(() => {
    if (!live) return;
    const ctrl = new AbortController();
    let timer: number | undefined;

    const load = async () => {
      try {
        const res = await fetch(`/api/blends/${encodeURIComponent(blendId)}?locale=${encodeURIComponent(locale)}`, {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const view = (await res.json()) as BlendView;
        setShelves(view.result.shelves);
        setShare(view.share);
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
  }, [blendId, locale, live, run]);

  const retry = useCallback(() => {
    attempt.current = 0;
    setStatus('loading');
    setRun((r) => r + 1);
  }, []);

  const requestShare = useCallback((format: ShareFormat) => {
    setShareRequest((prev) => ({ format, n: (prev?.n ?? 0) + 1 }));
  }, []);

  return (
    <Ctx value={{ blendId, status, shelves, share, setShare, retry, shareRequest, requestShare }}>{children}</Ctx>
  );
}
