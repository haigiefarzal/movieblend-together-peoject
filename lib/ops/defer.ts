import { after } from 'next/server';

/**
 * Jalanin kerjaan sampingan (log, analitik) SETELAH respons dikirim kalau lagi di dalam request;
 * di luar request (skrip, tes) langsung jalan. Error-nya nggak pernah bikin request gagal, tapi tetap
 * kelihatan di log Vercel (cuma nama + kode, tanpa isi).
 */
export function defer(task: () => Promise<unknown>): void {
  const run = () =>
    task().catch((error: unknown) => {
      console.warn(JSON.stringify({ level: 'warn', source: 'defer', message: error instanceof Error ? error.message.slice(0, 120) : 'error' }));
    });
  try {
    after(run);
  } catch {
    void run();
  }
}
