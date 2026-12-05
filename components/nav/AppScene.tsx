'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { SceneBackdrop } from '@/components/ui/SceneBackdrop';

/** Halaman di grup (app) yang dapet latar adegan bioskop (biar nggak sepi). Halaman padat (Ruang Ganti, Lobi) sengaja nggak. */
const SCENE_PAGES = new Set(['home']);

/** Dipasang sekali di layout (app); cuma muncul di halaman yang ada di SCENE_PAGES. */
export function AppScene() {
  const segment = useSelectedLayoutSegment();
  return segment && SCENE_PAGES.has(segment) ? <SceneBackdrop /> : null;
}
