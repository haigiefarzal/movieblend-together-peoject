/**
 * Antrian buka/tutup channel Realtime (B7, Orang B tiruan/haigie).
 *
 * Kenapa perlu: di realtime-js 2.x
 * - `channel(topic)` balikin channel LAMA kalau topic `realtime:<topic>` masih ada di daftar (walau lagi dibongkar), dan
 * - `removeChannel(ch)` / event close ngebuang SEMUA channel dengan topic yang sama (filter per topic, bukan per objek).
 *
 * Jadi sambung ulang cepat (reconnect, StrictMode mount dua kali, pindah ruang lalu balik) bisa nempelin handler kedua ke
 * channel yang lagi ditutup, atau `removeChannel` telat dari sambungan lama malah ngebuang channel baru. Di sini semua
 * operasi diantriin satu-satu: buka = bongkar dulu channel lain bertopic sama (ditunggu), baru bikin; tutup = cuma kalau
 * objek itu masih ada di daftar (kalau udah digantiin, dilewatin biar yang baru nggak ikut kebuang).
 */

export interface ChannelLike {
  topic: string;
}

export interface ChannelHost<C extends ChannelLike, O> {
  getChannels(): C[];
  channel(topic: string, opts: O): C;
  removeChannel(channel: C): Promise<unknown>;
}

export interface ChannelQueue<C extends ChannelLike, O> {
  /** Bongkar channel bertopic sama (kalau ada), bikin yang baru, lalu `setup` (pasang handler + subscribe) di dalam antrian. */
  open(topic: string, opts: O, setup: (channel: C) => void): Promise<C>;
  /** Tutup channel yang masih aktif. Yang udah digantiin channel baru bertopic sama dilewatin. */
  close(...channels: C[]): Promise<void>;
}

export const realtimeTopic = (topic: string) => `realtime:${topic}`;

export function channelQueue<C extends ChannelLike, O>(host: ChannelHost<C, O>): ChannelQueue<C, O> {
  let tail: Promise<unknown> = Promise.resolve();
  const serial = <T>(op: () => Promise<T>): Promise<T> => {
    const run = tail.then(op, op);
    tail = run.catch(() => undefined);
    return run;
  };
  const isLive = (c: C) => host.getChannels().includes(c);

  return {
    open: (topic, opts, setup) =>
      serial(async () => {
        const full = realtimeTopic(topic);
        for (const old of host.getChannels().filter((c) => c.topic === full)) {
          try {
            await host.removeChannel(old);
          } catch {
            /* socket putus: channel tetap dibuang dari daftar lewat event close */
          }
        }
        const ch = host.channel(topic, opts);
        setup(ch);
        return ch;
      }),
    close: (...channels) =>
      serial(async () => {
        for (const c of channels) {
          if (!isLive(c)) continue;
          try {
            await host.removeChannel(c);
          } catch {
            /* sama dengan di atas */
          }
        }
      }),
  };
}
