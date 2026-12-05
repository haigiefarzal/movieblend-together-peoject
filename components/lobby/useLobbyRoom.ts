'use client';

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { LobbyWorld, seedOf } from '@/lib/lobby/client/engine';
import { POSITION_THROTTLE_MS, type Emote, type PositionPayload } from '@/lib/lobby/client/presence';
import type { LobbySession, LobbyTransport, RoomLink } from '@/lib/lobby/client/types';

export type RoomStatus = 'joining' | 'connecting' | 'connected' | 'reconnecting';


/**
 * Jeda ambil roster ulang (presence dari userId yang belum dikenal). Kalau roster baru nggak nambah siapa-siapa, jedanya
 * dobel sampai `ROSTER_MAX_MS` (presence palsu nggak bisa bikin client nembak API terus); balik ke awal begitu ada yang
 * beneran masuk.
 */
const ROSTER_MIN_MS = 2000;
const ROSTER_MAX_MS = 60_000;
/**
 * Kode server yang artinya "kamu udah nggak kecatat di ruang ini" (sesi kedaluwarsa, atau dikeluarin/dipindah instance):
 * masuk lagi otomatis. Dibatasi `MAX_REJOINS` kali berturut-turut tanpa roster sukses, biar nggak muter terus kalau
 * server nolak terus (habis itu error dikembaliin ke pemanggil).
 */
const REJOIN_CODES: ReadonlySet<string> = new Set(['session_expired', 'not_in_lobby']);
const MAX_REJOINS = 3;

/** Fungsi murni biar bisa dites: kode error roster/heartbeat → masuk lagi, nyerah, atau coba lagi nanti. */
export function rosterFailure(code: string, rejoins: number): 'rejoin' | 'fail' | 'retry' {
  if (!REJOIN_CODES.has(code)) return 'retry';
  return rejoins >= MAX_REJOINS ? 'fail' : 'rejoin';
}

/**
 * Satu ruang Lobi (B7, Orang B tiruan/haigie): masuk → roster → Realtime → heartbeat. `session_expired` = masuk lagi
 * otomatis; error lain dikembaliin ke pemanggil (`onFail`). Posisi sendiri dikirim sebagai tujuan jalan (dibatasi 100 ms)
 * dan presence di-`track` tiap sampai, biar yang baru masuk langsung lihat posisi terakhir.
 */
export function useLobbyRoom({
  transport,
  self,
  roomId,
  onFail,
}: {
  transport: LobbyTransport;
  self: string;
  roomId: string;
  onFail: (code: string) => void;
}) {
  const [world, setWorld] = useState<LobbyWorld | null>(null);
  const [session, setSession] = useState<LobbySession | null>(null);
  const [status, setStatus] = useState<RoomStatus>('joining');
  const [attempt, setAttempt] = useState(0);
  const link = useRef<RoomLink | null>(null);
  /** Masuk-lagi otomatis berturut-turut sejak roster terakhir sukses. */
  const rejoins = useRef(0);
  const fail = useEffectEvent(onFail);
  /** Masuk lagi (sesi kedaluwarsa / dipindah instance): status balik ke "nyari tempat". */
  const again = useCallback(() => {
    setStatus('joining');
    setAttempt((a) => a + 1);
  }, []);
  const sendQueue = useRef<{ last: number; pending: PositionPayload | null; timer: ReturnType<typeof setTimeout> | null }>({ last: 0, pending: null, timer: null });

  useEffect(() => {
    let alive = true;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let rosterAt = 0;
    let rosterGap = ROSTER_MIN_MS;
    let rosterTimer: ReturnType<typeof setTimeout> | null = null;
    const q = sendQueue.current;

    (async () => {
      const joined = await transport.join(roomId);
      if (!alive) return;
      if (!joined.ok) return fail(joined.code);
      const s = joined.data;
      const w = new LobbyWorld(s.roomId, self, seedOf(self));

      const loadRoster = async () => {
        rosterAt = Date.now();
        const r = await transport.roster();
        if (!alive) return;
        if (r.ok) {
          rejoins.current = 0;
          const before = w.membersVersion;
          w.setRoster(r.data.members);
          rosterGap = w.membersVersion !== before ? ROSTER_MIN_MS : Math.min(rosterGap * 2, ROSTER_MAX_MS);
          return;
        }
        onServerError(r.code);
      };
      /** Gagal (termasuk roster pertama): jaringan/429 → coba lagi dengan jeda dobel; keluar ruang → masuk lagi. */
      const onServerError = (code: string) => {
        const next = rosterFailure(code, rejoins.current);
        if (next === 'rejoin') {
          rejoins.current += 1;
          return again();
        }
        if (next === 'fail') return fail(code);
        rosterGap = Math.min(rosterGap * 2, ROSTER_MAX_MS);
        refreshRoster();
      };
      const refreshRoster = () => {
        if (rosterTimer) return;
        const wait = Math.max(0, rosterAt + rosterGap - Date.now());
        rosterTimer = setTimeout(() => {
          rosterTimer = null;
          void loadRoster();
        }, wait);
      };
      await loadRoster();
      if (!alive) return;

      const l = await transport.connectRoom(s, self, {
        onSync: (present) => {
          if (w.syncPresence(present)) refreshRoster();
        },
        onMove: (raw) => {
          w.applyMove(raw);
        },
        onEmote: (raw) => {
          w.applyEmote(raw, performance.now());
        },
        onStatus: (st) => {
          if (!alive) return;
          setStatus(st);
          if (st === 'connected') {
            const me = w.selfAvatar;
            link.current?.track({ x: me.x, y: me.y, facing: me.facing });
          }
        },
      });
      if (!alive) return l.close();
      link.current = l;
      setSession(s);
      setWorld(w);
      heartbeat = setInterval(async () => {
        const r = await transport.heartbeat();
        if (!alive || r.ok) return;
        // Heartbeat yang gagal karena jaringan dibiarin (detak berikutnya nyoba lagi); keluar ruang = masuk lagi.
        const next = rosterFailure(r.code, rejoins.current);
        if (next === 'rejoin') {
          rejoins.current += 1;
          again();
        } else if (next === 'fail') fail(r.code);
      }, s.heartbeatSeconds * 1000);
    })();

    return () => {
      alive = false;
      if (heartbeat) clearInterval(heartbeat);
      if (rosterTimer) clearTimeout(rosterTimer);
      if (q.timer) clearTimeout(q.timer);
      q.pending = null;
      q.timer = null;
      link.current?.close();
      link.current = null;
    };
  }, [transport, self, roomId, attempt, again]);

  // Tutup tab / pindah halaman: keluar ruang (sesi juga kedaluwarsa sendiri 2 menit).
  useEffect(() => {
    const bye = () => void transport.leave(true);
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
  }, [transport]);

  /** Kirim tujuan jalan; maks satu per 100 ms, yang terakhir menang. */
  const sendMove = useCallback(
    (p: PositionPayload) => {
      const q = sendQueue.current;
      const flush = () => {
        q.timer = null;
        if (!q.pending) return;
        link.current?.move({ userId: self, ...q.pending });
        q.pending = null;
        q.last = Date.now();
      };
      q.pending = p;
      const wait = q.last + POSITION_THROTTLE_MS - Date.now();
      if (wait <= 0) flush();
      else if (!q.timer) q.timer = setTimeout(flush, wait);
    },
    [self],
  );

  const track = useCallback((p: PositionPayload) => link.current?.track(p), []);

  const emote = useCallback(
    async (kind: Emote) => {
      world?.emoteSelf(kind, performance.now());
      return transport.emote(kind);
    },
    [transport, world],
  );

  /** Masuk ulang ruang yang sama (mis. setelah blokir: server mindahin instance). */
  const rejoin = again;

  return { world, session, status, sendMove, track, emote, rejoin };
}
