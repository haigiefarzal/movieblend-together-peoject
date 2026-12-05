'use client';

import { useEffect, useEffectEvent, useId, useMemo, useRef } from 'react';
import type { LobbyWorld } from '@/lib/lobby/client/engine';
import { toScreen } from '@/lib/lobby/client/iso';
import type { PositionPayload } from '@/lib/lobby/client/presence';
import { browserHost, FrameLoop } from '@/lib/lobby/client/loop';
import { animatedWalls, buildScene, drawFrame, IDLE_TICK_MS, pick, SpriteCache, type Scene } from '@/lib/lobby/client/render';

/**
 * Panggung kanvas Lobi (B7, Orang B tiruan/haigie).
 * - Zoom bilangan bulat (min 2×: avatar ±52 × 64 px CSS = target sentuh), kamera ngikut avatar sendiri kalau ruangan
 *   lebih gede dari layar (HP), geser pakai drag.
 * - Loop cuma jalan kalau ada yang gerak / emote / animasi santai; reduced motion = gambar ulang cuma pas berubah.
 *   Berhenti kalau tab disembunyiin atau panggung di luar layar. Paling banyak satu frame yang nunggu: `wake()` dari
 *   dalam `frame()` (dunia berubah pas `tick`) cuma nandain "gambar ulang", nggak ngantri frame baru.
 * - Kanvas `aria-hidden`; pembungkusnya fokus-able (`role="application"`): panah = jalan satu tile, instruksinya dibacain.
 *   Semua aksi orang juga ada di daftar "Orang di sini" (tanpa kanvas).
 */
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | undefined> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export function LobbyStage({
  world,
  reduced,
  selected,
  label,
  help,
  onTapAvatar,
  onWalk,
  onArrive,
  className,
}: {
  world: LobbyWorld;
  reduced: boolean;
  selected: string | null;
  label: string;
  help: string;
  onTapAvatar: (userId: string) => void;
  onWalk: (dest: PositionPayload) => void;
  onArrive: (pos: PositionPayload) => void;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const helpId = useId();
  const scene = useRef<Scene | null>(null);
  const sprites = useMemo(() => new SpriteCache(), []);
  const state = useRef({ cssW: 0, cssH: 0, dpr: 1, zoom: 2, camX: 0, camY: 0, manual: false, wake: () => {} });
  const selectedRef = useRef(selected);
  const tap = useEffectEvent(onTapAvatar);
  const walk = useEffectEvent(onWalk);
  const arrive = useEffectEvent(onArrive);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sc = (scene.current = buildScene(world.map));
    const st = state.current;
    let drawnVersion = -1;
    let lastDraw = 0;
    let onScreen = true;

    const targetCamera = () => {
      const viewW = st.cssW / st.zoom;
      const viewH = st.cssH / st.zoom;
      const me = toScreen(world.selfAvatar, sc.view);
      const fit = (size: number, view: number, focus: number) =>
        size <= view ? -(view - size) / 2 : Math.min(size - view, Math.max(0, focus - view / 2));
      return { x: fit(sc.width, viewW, me.x), y: fit(sc.height, viewH, me.y - 16) };
    };

    const draw = (now: number) => {
      const k = st.zoom * st.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#212830';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(k, 0, 0, k, Math.round(-st.camX * k), Math.round(-st.camY * k));
      drawFrame(ctx, sc, world, { now, reduced, selected: selectedRef.current, sprites });
      drawnVersion = world.version;
      lastDraw = now;
      loop.dirty = false;
    };

    const loop = new FrameLoop(browserHost, IDLE_TICK_MS, (now, dt) => {
      const { arrived, busy } = world.tick(dt, now, reduced);
      if (arrived) arrive(arrived);
      let cameraMoving = false;
      if (!st.manual) {
        const t = targetCamera();
        if (reduced) Object.assign(st, t);
        else {
          const a = 1 - Math.exp(-dt * 7);
          st.camX += (t.x - st.camX) * a;
          st.camY += (t.y - st.camY) * a;
          cameraMoving = Math.abs(t.x - st.camX) > 0.3 || Math.abs(t.y - st.camY) > 0.3;
          if (!cameraMoving) Object.assign(st, t);
        }
      }
      const ambient = !reduced && (animatedWalls(world.map.theme) || world.avatars.size > 0);
      if (loop.dirty || drawnVersion !== world.version || busy || cameraMoving || (ambient && now - lastDraw >= IDLE_TICK_MS)) draw(now);
      return busy || cameraMoving ? 'busy' : ambient ? 'idle' : 'stop';
    });
    st.wake = () => loop.wake();

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      st.cssW = Math.max(1, r.width);
      st.cssH = Math.max(1, r.height);
      st.dpr = Math.min(3, window.devicePixelRatio || 1);
      st.zoom = Math.max(2, Math.min(4, Math.floor(Math.min(st.cssW / sc.width, st.cssH / sc.height))));
      canvas.width = Math.round(st.cssW * st.dpr);
      canvas.height = Math.round(st.cssH * st.dpr);
      canvas.style.width = `${st.cssW}px`;
      canvas.style.height = `${st.cssH}px`;
      if (!st.manual) Object.assign(st, targetCamera());
      loop.wake();
    };

    const syncVisible = () => loop.setVisible(onScreen && document.visibilityState === 'visible');
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => {
      onScreen = Boolean(e?.isIntersecting);
      syncVisible();
    });
    io.observe(wrap);
    document.addEventListener('visibilitychange', syncVisible);
    const unsub = world.subscribe(() => loop.wake());
    resize();

    return () => {
      unsub();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', syncVisible);
      loop.stop();
      st.wake = () => {};
      sprites.prune(new Set());
    };
  }, [world, reduced, sprites]);

  // Cincin "dipilih" berubah = gambar ulang.
  useEffect(() => {
    selectedRef.current = selected;
    state.current.wake();
  }, [selected]);

  // Tap / drag.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const st = state.current;
    let down: { x: number; y: number; camX: number; camY: number; id: number } | null = null;
    let panned = false;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, camX: st.camX, camY: st.camY, id: e.pointerId };
      panned = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (!panned && Math.hypot(dx, dy) > 8) {
        panned = true;
        wrap.setPointerCapture(e.pointerId);
      }
      if (panned && scene.current) {
        const sc = scene.current;
        const viewW = st.cssW / st.zoom;
        const viewH = st.cssH / st.zoom;
        st.manual = true;
        st.camX = sc.width <= viewW ? st.camX : Math.min(sc.width - viewW, Math.max(0, down.camX - dx / st.zoom));
        st.camY = sc.height <= viewH ? st.camY : Math.min(sc.height - viewH, Math.max(0, down.camY - dy / st.zoom));
        st.wake();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const wasPan = panned;
      down = null;
      if (wasPan || !scene.current) return;
      const r = wrap.getBoundingClientRect();
      const p = { x: (e.clientX - r.left) / st.zoom + st.camX, y: (e.clientY - r.top) / st.zoom + st.camY };
      const hit = pick(world, scene.current.view, p);
      if ('userId' in hit) tap(hit.userId);
      else {
        const dest = world.walkTo(hit.tile.x, hit.tile.y);
        if (dest) {
          st.manual = false;
          walk(dest);
        }
      }
    };
    const onCancel = () => {
      down = null;
    };
    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onCancel);
    return () => {
      wrap.removeEventListener('pointerdown', onDown);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerup', onUp);
      wrap.removeEventListener('pointercancel', onCancel);
    };
  }, [world]);

  return (
    <div
      ref={wrapRef}
      role="application"
      aria-label={label}
      aria-describedby={helpId}
      tabIndex={0}
      onKeyDown={(e) => {
        const dir = KEYS[e.key];
        if (!dir) return;
        e.preventDefault();
        const dest = world.step(dir);
        if (dest) {
          state.current.manual = false;
          onWalk(dest);
        }
      }}
      className={`relative touch-pinch-zoom select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-text focus-visible:ring-inset ${className ?? ''}`}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 block [image-rendering:pixelated]" />
      <p id={helpId} className="sr-only">
        {help}
      </p>
    </div>
  );
}
