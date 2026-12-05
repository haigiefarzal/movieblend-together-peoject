/**
 * Penjadwal frame panggung Lobi (B7, Orang B tiruan/haigie). Dipisah dari komponen biar bisa dites tanpa browser.
 *
 * Aturannya:
 * - Paling banyak **satu** `requestAnimationFrame` yang nunggu. `wake()` dari dalam frame (dunia berubah pas `tick`)
 *   cuma nandain `dirty`; ujung frame yang mutusin frame berikutnya.
 * - `onFrame` balikin `'busy'` (frame berikutnya langsung), `'idle'` (frame santai setelah `idleMs`), atau `'stop'`.
 * - Timer santai selalu dibersihin sebelum diganti, jadi nggak ada rantai timer yang numpuk.
 * - Nggak kelihatan (tab disembunyiin / panggung di luar layar) = nggak ngejadwalin apa-apa sampai kelihatan lagi.
 */
export type FrameResult = 'busy' | 'idle' | 'stop';

export interface LoopHost {
  raf: (fn: (now: number) => void) => number;
  caf: (id: number) => void;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (id: unknown) => void;
  now: () => number;
}

export const browserHost: LoopHost = {
  raf: (fn) => requestAnimationFrame(fn),
  caf: (id) => cancelAnimationFrame(id),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  now: () => performance.now(),
};

export class FrameLoop {
  /** Ada yang minta gambar ulang. `onFrame` yang ngereset (habis gambar). */
  dirty = true;
  private raf = 0;
  private timer: unknown = null;
  private inFrame = false;
  private visible = true;
  private stopped = false;
  private last: number;

  constructor(
    private readonly host: LoopHost,
    private readonly idleMs: number,
    private readonly onFrame: (now: number, dt: number) => FrameResult,
  ) {
    this.last = host.now();
  }

  /** Jumlah frame yang lagi nunggu (0 atau 1). Buat tes. */
  get pending(): number {
    return this.raf ? 1 : 0;
  }

  /** Ada timer santai yang nunggu. Buat tes. */
  get idling(): boolean {
    return this.timer !== null;
  }

  private clearIdle() {
    if (this.timer !== null) this.host.clearTimer(this.timer);
    this.timer = null;
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.stopped) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.inFrame = true;
    let result: FrameResult = 'stop';
    try {
      result = this.onFrame(now, dt);
    } finally {
      this.inFrame = false;
    }
    this.clearIdle();
    if (!this.visible || this.stopped || this.raf) return;
    // `dirty` yang masih nyala = ada perubahan setelah gambar (mis. callback di dalam frame): satu frame lagi.
    if (result === 'busy' || this.dirty) this.raf = this.host.raf(this.frame);
    else if (result === 'idle')
      this.timer = this.host.setTimer(() => {
        this.timer = null;
        if (!this.raf && this.visible && !this.stopped) {
          this.last = this.host.now();
          this.raf = this.host.raf(this.frame);
        }
      }, this.idleMs);
  };

  /** Minta gambar ulang (dan jalanin loop kalau lagi diem). */
  wake() {
    this.dirty = true;
    if (this.inFrame || !this.visible || this.stopped || this.raf) return;
    this.clearIdle();
    this.last = this.host.now();
    this.raf = this.host.raf(this.frame);
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
    else {
      this.clearIdle();
      if (this.raf) this.host.caf(this.raf);
      this.raf = 0;
    }
  }

  stop() {
    this.stopped = true;
    this.clearIdle();
    if (this.raf) this.host.caf(this.raf);
    this.raf = 0;
  }
}
