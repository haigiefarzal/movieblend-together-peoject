'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** `matchMedia` sebagai state. Server & render pertama = `false` (HP dulu), lalu nyusul ukuran asli. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (fn: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', fn);
      return () => m.removeEventListener('change', fn);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
