'use client';

import { useEffect, useState } from 'react';

/** Batas `setTimeout` (±24,8 hari). Lebih lama dari itu dicicil. */
const MAX_DELAY = 2_147_483_647;

/**
 * `true` selama sekarang masih sebelum `until` (ISO). Begitu lewat jadi `false` tanpa reload: satu timer pas waktunya
 * (bukan polling). Dipakai buat mute Lobi: banner hilang + emote nyala lagi pas `mutedUntil` lewat. Server tetap yang
 * mutusin (dia ngecek mute tiap request), ini cuma biar tampilan nggak nyangkut.
 */
export function useActiveUntil(until: string | null): boolean {
  const end = until ? Date.parse(until) : Number.NaN;
  const [expired, setExpired] = useState<string | null>(null);
  useEffect(() => {
    if (!until || !Number.isFinite(end)) return;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = end - Date.now();
      if (left <= 0) setExpired(until);
      else id = setTimeout(tick, Math.min(left, MAX_DELAY));
    };
    id = setTimeout(tick, Math.min(Math.max(0, end - Date.now()), MAX_DELAY));
    return () => clearTimeout(id);
  }, [until, end]);
  return until !== null && Number.isFinite(end) && expired !== until;
}
