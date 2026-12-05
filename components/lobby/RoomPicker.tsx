'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { roomMap, type RoomTheme } from '@/lib/lobby/client/rooms';
import { buildScene } from '@/lib/lobby/client/render';
import { toScreen } from '@/lib/lobby/client/iso';
import type { LobbyRoom } from '@/lib/lobby/client/types';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';

/** Nama tema ruang buat key i18n (`lobby.rooms.<tema>`). Ruang server baru tanpa peta = tema lobi utama. */
export const themeOf = (roomId: string): RoomTheme => roomMap(roomId).theme;

/** Cuplikan ruang: latar + properti dari renderer yang sama dengan panggung (tanpa avatar). */
export function RoomThumb({ roomId, className }: { roomId: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const scene = buildScene(roomMap(roomId));
    c.width = scene.width;
    c.height = scene.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#212830';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(scene.background, 0, 0);
    for (const p of [...scene.props].sort((a, b) => a.tx + a.ty - (b.tx + b.ty))) {
      const s = toScreen({ x: p.tx, y: p.ty }, scene.view);
      ctx.drawImage(p.canvas, s.x - p.ax, s.y - p.ay);
    }
  }, [roomId]);
  return <canvas ref={ref} aria-hidden className={cx('block aspect-[432/296] w-full [image-rendering:pixelated]', className)} />;
}

/**
 * Pilih ruang (B7): 4 kartu dengan cuplikan, jumlah orang, dan tombol masuk. `online` = semua salinan ruang itu,
 * `capacity` = per salinan (server buka salinan baru kalau satu penuh), jadi tombol masuk selalu ada; kalau semua
 * salinan penuh, server balikin `room_full` dan pesannya tampil di atas daftar.
 */
export function RoomPicker({ rooms, onEnter }: { rooms: LobbyRoom[]; onEnter: (roomId: string) => void }) {
  const t = useTranslations('lobby');
  const capacity = Math.max(0, ...rooms.map((r) => r.capacity));
  return (
    <section aria-labelledby="lobby-rooms" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 id="lobby-rooms" tabIndex={-1} className="font-display text-display-sm outline-none">
          {t('pickRoom')}
        </h2>
        {capacity > 0 && <p className="max-w-prose text-sm text-muted">{t('pickRoomLede', { capacity })}</p>}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {rooms.map((r) => {
          const theme = themeOf(r.id);
          const name = t(`rooms.${theme}`);
          return (
            <li key={r.id} className="flex flex-col overflow-hidden rounded-card border border-line bg-surface">
              <RoomThumb roomId={r.id} className="border-b border-line" />
              <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-xl leading-tight">{name}</h3>
                  <p className="shrink-0 rounded-full border border-line px-2.5 py-0.5 font-pixel text-lg leading-6 text-muted">
                    {t('roomOnline', { online: r.online })}
                  </p>
                </div>
                <p className="text-sm leading-relaxed text-muted">{t(`roomBlurb.${theme}`)}</p>
                <div className="mt-auto pt-1">
                  <Button variant="secondary" chevron onClick={() => onEnter(r.id)}>
                    {t('enterRoom', { room: name })}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
