import { after } from 'next/server';

/**
 * Jalanin kerjaan sampingan (log, analitik) SETELAH respons dikirim kalau lagi di dalam request;
 * di luar request (skrip, tes) langsung jalan. Error-nya selalu ditelan: sampingan nggak boleh
 * bikin request gagal.
 */
export function defer(task: () => Promise<unknown>): void {
  const run = () => task().catch(() => undefined);
  try {
    after(run);
  } catch {
    void run();
  }
}
