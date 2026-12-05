'use client';

import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { pickRenderMode, readDeviceSignals, type DeviceSignals, type RenderMode } from '@/three/device';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

// Sinyal yang nggak berubah selama sesi (WebGL2, RAM, core) dibaca sekali aja: bikin konteks WebGL itu mahal.
let staticSignals: Omit<DeviceSignals, 'reducedMotion'> | undefined;

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/**
 * Mode render karakter buat perangkat ini. `null` di server / render pertama (SSR nggak tahu perangkatnya).
 * Ikut berubah kalau pengguna nyalain/matiin "kurangi gerakan" di sistem.
 */
export function useRenderMode(hasVideo: boolean, override?: RenderMode): RenderMode | null {
  const detected = useSyncExternalStore<RenderMode | null>(
    subscribe,
    () => {
      staticSignals ??= readDeviceSignals();
      const reducedMotion = window.matchMedia(REDUCED_MOTION).matches;
      return pickRenderMode({ ...staticSignals, reducedMotion }, { hasVideo });
    },
    () => null,
  );
  return override ?? detected;
}

/** true setelah elemen masuk (atau hampir masuk) layar. Dipakai buat lazy load kanvas 3D. */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '200px'): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, seen]);
  return seen;
}
