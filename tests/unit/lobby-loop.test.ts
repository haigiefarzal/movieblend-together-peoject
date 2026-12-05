import { describe, expect, it } from 'vitest';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import { LobbyWorld } from '@/lib/lobby/client/engine';
import { FrameLoop, type FrameResult, type LoopHost } from '@/lib/lobby/client/loop';

/** Host palsu: rAF & timer diantri manual, jam maju 16,7 ms per frame. */
function fakeHost() {
  let clock = 1000;
  let id = 1;
  const frames = new Map<number, (t: number) => void>();
  const timers = new Map<number, () => void>();
  const host: LoopHost = {
    raf: (fn) => (frames.set(id, fn), id++),
    caf: (n) => void frames.delete(n),
    setTimer: (fn) => (timers.set(id, fn), id++),
    clearTimer: (n) => void timers.delete(n as number),
    now: () => clock,
  };
  return {
    host,
    frames,
    timers,
    /** Jalanin semua frame yang lagi nunggu (satu "vsync"). */
    tick() {
      clock += 16.7;
      const batch = [...frames];
      frames.clear();
      for (const [, fn] of batch) fn(clock);
      return batch.length;
    },
    fireTimers() {
      const batch = [...timers];
      timers.clear();
      for (const [, fn] of batch) fn();
    },
  };
}

const SELF = '00000000-0000-4000-8000-0000000000aa';

describe('FrameLoop: paling banyak satu frame nunggu', () => {
  it('jalan jauh: wake() dari dalam tick nggak ngelipatgandain frame, berhenti pas sampai', () => {
    const h = fakeHost();
    const world = new LobbyWorld('main', SELF, 1);
    world.setRoster([{ userId: SELF, avatar: DEFAULT_LOADOUT, signatureColor: null }]);
    let draws = 0;
    const loop = new FrameLoop(h.host, 900, (now, dt): FrameResult => {
      const { busy } = world.tick(dt, now, false);
      if (loop.dirty || busy) {
        draws++;
        loop.dirty = false;
      }
      return busy ? 'busy' : 'stop';
    });
    world.subscribe(() => loop.wake());
    loop.wake();
    expect(world.walkTo(1, 10)).not.toBeNull();
    let frames = 0;
    while (h.frames.size && frames < 2000) {
      expect(h.frames.size).toBe(1);
      expect(h.tick()).toBe(1);
      frames++;
    }
    expect(frames).toBeGreaterThan(5);
    expect(frames).toBeLessThan(2000);
    expect(world.selfAvatar.path).toHaveLength(0);
    expect(draws).toBeLessThanOrEqual(frames);
    expect(h.timers.size).toBe(0);
  });

  it('frame santai: timer lama selalu dibersihin, nggak ada rantai timer numpuk', () => {
    const h = fakeHost();
    const loop = new FrameLoop(h.host, 900, () => {
      loop.dirty = false; // gambar
      return 'idle';
    });
    loop.wake();
    for (let i = 0; i < 20; i++) {
      h.tick();
      loop.wake();
      loop.wake();
      expect(h.frames.size).toBeLessThanOrEqual(1);
      expect(h.timers.size).toBeLessThanOrEqual(1);
    }
    h.tick();
    expect(h.timers.size).toBe(1);
    h.fireTimers();
    expect(h.frames.size).toBe(1);
  });

  it('wake() pas nggak kelihatan nggak ngejadwalin; kelihatan lagi = satu frame; stop() bersihin semua', () => {
    const h = fakeHost();
    const loop = new FrameLoop(h.host, 900, () => 'busy');
    loop.setVisible(false);
    loop.wake();
    expect(h.frames.size).toBe(0);
    loop.setVisible(true);
    loop.setVisible(true);
    expect(h.frames.size).toBe(1);
    loop.stop();
    expect(h.frames.size).toBe(0);
    loop.wake();
    expect(h.frames.size).toBe(0);
  });

  it('perubahan setelah gambar (dirty nyala lagi di ujung frame) dapet satu frame tambahan, bukan dua', () => {
    const h = fakeHost();
    let n = 0;
    const loop = new FrameLoop(h.host, 900, () => {
      loop.dirty = false;
      if (n++ === 0) loop.wake(); // mis. callback `arrive` di dalam frame
      return 'stop';
    });
    loop.wake();
    h.tick();
    expect(h.frames.size).toBe(1);
    h.tick();
    expect(h.frames.size).toBe(0);
  });
});
