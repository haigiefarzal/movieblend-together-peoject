'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/**
 * true kalau pengguna minta gerakan dikurangi (atau Save-Data nyala).
 * `null` di server / render pertama, biar animasi nggak sempat jalan sebelum dicek.
 */
export function useReducedMotion(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    subscribe,
    () => {
      const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
      return window.matchMedia(QUERY).matches || !!nav.connection?.saveData;
    },
    () => null,
  );
}
