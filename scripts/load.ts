/**
 * Tes beban sederhana (tanpa dependensi): N koneksi paralel nembak path yang sama selama D detik,
 * lalu cetak p50/p95/p99 + jumlah per status.
 *
 *   pnpm load <baseUrl> [--duration 20] [--concurrency 20] [--path /en] [--path /api/health] [--cookie "<cookie>"]
 *
 * JANGAN diarahkan ke produksi tanpa izin (rate limit per IP bakal kepicu dan ngisi log). Pakai staging.
 * Catatan: semua request dari satu IP, jadi route yang dibatasi per IP (undangan, profil publik, kartu share)
 * memang bakal balik 429 setelah batasnya. Itu yang mau dilihat juga: 429 harus cepat dan murah.
 */
import { performance } from 'node:perf_hooks';

interface Options {
  base: string;
  duration: number;
  concurrency: number;
  paths: string[];
  cookie?: string;
}

function parseArgs(argv: string[]): Options {
  const [base, ...rest] = argv;
  if (!base || !/^https?:\/\//.test(base)) {
    console.error('Pakai: pnpm load <baseUrl> [--duration 20] [--concurrency 20] [--path /en] [--cookie "..."]');
    process.exit(1);
  }
  const options: Options = { base: base.replace(/\/$/, ''), duration: 20, concurrency: 20, paths: [] };
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (value === undefined) break;
    if (flag === '--duration') options.duration = Number(value);
    else if (flag === '--concurrency') options.concurrency = Number(value);
    else if (flag === '--path') options.paths.push(value);
    else if (flag === '--cookie') options.cookie = value;
  }
  if (!options.paths.length) options.paths = ['/en', '/api/health'];
  return options;
}

function percentile(sorted: number[], p: number) {
  if (!sorted.length) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

async function run(options: Options, path: string) {
  const url = options.base + path;
  const latencies: number[] = [];
  const statuses = new Map<string, number>();
  const deadline = performance.now() + options.duration * 1000;
  const headers: Record<string, string> = { 'user-agent': 'movieblend-load/1' };
  if (options.cookie) headers.cookie = options.cookie;

  async function worker() {
    while (performance.now() < deadline) {
      const start = performance.now();
      let key: string;
      try {
        const res = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(15_000) });
        await res.arrayBuffer();
        key = String(res.status);
      } catch (error) {
        key = (error as Error).name === 'TimeoutError' ? 'timeout' : 'error';
      }
      latencies.push(performance.now() - start);
      statuses.set(key, (statuses.get(key) ?? 0) + 1);
    }
  }

  await Promise.all(Array.from({ length: options.concurrency }, worker));
  const sorted = latencies.sort((x, y) => x - y);
  return {
    path,
    requests: sorted.length,
    rps: sorted.length / options.duration,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    statuses: Object.fromEntries([...statuses].sort()),
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log(`Beban ${options.concurrency} paralel × ${options.duration} dtk ke ${options.base}`);
  for (const path of options.paths) {
    const r = await run(options, path);
    console.log(
      `${r.path.padEnd(40)} ${String(r.requests).padStart(6)} req  ${r.rps.toFixed(1).padStart(6)} rps  ` +
        `p50 ${r.p50.toFixed(0)} ms  p95 ${r.p95.toFixed(0)} ms  p99 ${r.p99.toFixed(0)} ms  ${JSON.stringify(r.statuses)}`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
