'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { buttonClass } from '@/components/ui/Button';
import type { Relationship } from '@/lib/types';
import type { RevealMember } from './Reveal';
import { RevealDialog } from './RevealDialog';

export interface RevealGateProps {
  blendId: string;
  score: number;
  relationship: Relationship;
  a: RevealMember;
  b: RevealMember;
  you: 'a' | 'b';
  /** Datang dari "Setuju" (?reveal=1): reveal wajib main, halaman ditutup dari server biar nggak kedip. */
  forced: boolean;
  /** id judul halaman hasil; fokus balik ke sini setelah reveal ditutup. */
  returnFocusTo: string;
}

const seenKey = (id: string) => `mb.reveal.${id}`;

/**
 * Pintu reveal di halaman hasil (B3). Main otomatis sekali per blend per perangkat (yang diundang lewat ?reveal=1,
 * pengundang pas pertama buka hasilnya), bisa diputar ulang dari tombol. Flag "udah lihat" di localStorage cuma
 * kenyamanan: boleh hilang (mode privat, storage diblokir), paling reveal-nya main sekali lagi.
 */
export function RevealGate({ blendId, score, relationship, a, b, you, forced, returnFocusTo }: RevealGateProps) {
  const t = useTranslations('reveal');
  const [open, setOpen] = useState(false);
  const [decided, setDecided] = useState(false);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(seenKey(blendId)) === '1';
    } catch {
      // storage diblokir: anggap belum lihat
    }
    const play = forced || !seen;
    // Diubah dari callback (bukan langsung di badan effect). Flag ditulis di sini juga, bukan di badan effect:
    // StrictMode/remount bisa ngejalanin effect dua kali, dan putaran kedua jangan sampai kebaca "udah lihat".
    const id = window.setTimeout(() => {
      if (play) {
        try {
          window.localStorage.setItem(seenKey(blendId), '1');
        } catch {
          // abaikan
        }
      }
      setOpen(play);
      setDecided(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, [blendId, forced]);

  const close = () => {
    setOpen(false);
    // Buang ?reveal=1 biar refresh nggak muter lagi (Next.js ikut nyinkronin history API).
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('reveal')) {
        url.searchParams.delete('reveal');
        window.history.replaceState(window.history.state, '', url);
      }
    } catch {
      // abaikan
    }
  };

  const replay = () => {
    setRun((r) => r + 1);
    setOpen(true);
  };

  return (
    <>
      {forced && !decided ? (
        // Penutup dari server sampai dialog kebuka. Hilang sendiri kalau JS gagal jalan.
        <div aria-hidden className="fixed inset-0 z-[60] bg-ink" style={{ animation: 'mb-rv-uncover 0s 2.5s forwards' }} />
      ) : null}

      <button type="button" onClick={replay} className={buttonClass('secondary')}>
        <ReplayIcon />
        {t('replayReveal')}
      </button>

      <RevealDialog
        open={open}
        run={run}
        score={score}
        relationship={relationship}
        a={a}
        b={b}
        you={you}
        primaryLabel={t('seeBlend')}
        onPrimary={close}
        onClose={close}
        onReplay={replay}
        onClosed={() => document.getElementById(returnFocusTo)?.focus()}
      />
    </>
  );
}

/** Panah putar pixel 8 × 8. */
function ReplayIcon() {
  return (
    <svg viewBox="0 0 8 8" className="size-3.5" shapeRendering="crispEdges" aria-hidden>
      <path d="M2 1h3v1H2zM1 2h1v4H1zM2 6h4v1H2zM6 4h1v2H6zM5 0h1v3H5zM6 1h1v1H6z" fill="currentColor" />
    </svg>
  );
}
