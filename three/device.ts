// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
/**
 * Mau render karakter pakai apa di perangkat ini. Fungsi murni biar gampang dites.
 *
 * - `canvas`: 3D beneran (React Three Fiber).
 * - `video`: MP4 hasil render Blender (HP lemah / tanpa WebGL2).
 * - `still`: pose akhir diam, tanpa gerak (prefers-reduced-motion, sesuai docs/moments.md; juga Save-Data).
 */
export type RenderMode = 'canvas' | 'video' | 'still';

export interface DeviceSignals {
  reducedMotion: boolean;
  webgl2: boolean;
  /** navigator.connection.saveData */
  saveData?: boolean;
  /** navigator.deviceMemory dalam GB (Chrome/Android aja; dibulatkan ke 0.25/0.5/1/2/4/8). */
  deviceMemory?: number;
  /** navigator.hardwareConcurrency */
  cores?: number;
}

/** HP kelas bawah: RAM ≤ 2 GB atau ≤ 2 core. HP kelas menengah (4 GB, 8 core) tetap dapet 3D. */
export function isLowEnd(s: Pick<DeviceSignals, 'deviceMemory' | 'cores'>): boolean {
  return (s.deviceMemory !== undefined && s.deviceMemory <= 2) || (s.cores !== undefined && s.cores <= 2);
}

export function pickRenderMode(s: DeviceSignals, opts: { hasVideo: boolean }): RenderMode {
  if (s.reducedMotion || s.saveData) return 'still';
  if (!s.webgl2 || isLowEnd(s)) return opts.hasVideo ? 'video' : 'still';
  return 'canvas';
}

/** Baca sinyal dari browser. Cuma dipanggil di client (useEffect). */
export function readDeviceSignals(): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let webgl2 = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    webgl2 = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl2 = false;
  }
  return {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    webgl2,
    saveData: nav.connection?.saveData,
    deviceMemory: nav.deviceMemory,
    cores: nav.hardwareConcurrency || undefined,
  };
}
