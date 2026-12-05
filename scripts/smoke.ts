/**
 * Smoke test deploy (H-1 dan tiap habis deploy di hari H):
 *   pnpm smoke <baseUrl>          mis. pnpm smoke https://movieblend.vercel.app
 *
 * CUMA BACA: nggak bikin user, nggak nulis data, aman ke produksi. Request-nya sedikit (±20), jadi nggak
 * makan kuota rate limit. Keluar kode 1 kalau ada yang gagal. Serangan beneran ada di `pnpm attack` (staging).
 */

export {};

const arg = process.argv[2]?.replace(/\/$/, '');
if (!arg || !/^https?:\/\//.test(arg)) {
  console.error('Pakai: pnpm smoke <baseUrl>');
  process.exit(1);
}
const base: string = arg;
const isHttps = base.startsWith('https://');

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, ok: boolean, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `  (${detail})` : ''}`);
}

async function get(path: string, init: RequestInit = {}) {
  const started = performance.now();
  const res = await fetch(`${base}${path}`, { redirect: 'manual', ...init });
  return { res, ms: Math.round(performance.now() - started) };
}

async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    check(name, false, err instanceof Error ? err.message : String(err));
  }
}

const RANDOM_UUID = '00000000-0000-4000-8000-000000000000';

await step('health: situs + database hidup', async () => {
  const { res, ms } = await get('/api/health');
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
  check('health: situs + database hidup', res.status === 200 && body.ok === true, `${res.status}, ${ms} ms`);
});

for (const path of ['/en', '/id', '/en/login', '/id/login']) {
  await step(`halaman ${path}`, async () => {
    const { res, ms } = await get(path);
    const html = await res.text();
    check(`halaman ${path} 200`, res.status === 200 && html.includes('</html>'), `${res.status}, ${ms} ms`);
  });
}

await step('root diarahkan ke locale', async () => {
  const { res } = await get('/');
  const loc = res.headers.get('location') ?? '';
  check('root diarahkan ke locale', [307, 308].includes(res.status) && /\/(en|id)(\/|$)/.test(loc), `${res.status} → ${loc}`);
});

await step('header keamanan', async () => {
  const { res } = await get('/en');
  const h = res.headers;
  const csp = h.get('content-security-policy') ?? '';
  check('CSP ada + frame-ancestors none + object-src none', /frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp), csp ? 'ok' : 'nggak ada CSP');
  check('X-Content-Type-Options nosniff', h.get('x-content-type-options') === 'nosniff');
  check('Referrer-Policy', Boolean(h.get('referrer-policy')));
  if (isHttps) check('HSTS', /max-age=\d{7,}/.test(h.get('strict-transport-security') ?? ''));
});

await step('API tanpa login', async () => {
  for (const path of ['/api/me', '/api/me/items', '/api/me/export']) {
    const { res } = await get(path);
    check(`${path} tanpa login → 401`, res.status === 401, String(res.status));
  }
});

await step('POST dari situs lain ditolak', async () => {
  const { res } = await get('/api/blends', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    body: JSON.stringify({ relationship: 'bestie', locale: 'en' }),
  });
  check('POST /api/blends dengan Origin asing → 401/403', [401, 403].includes(res.status), String(res.status));
});

await step('data yang nggak ada → 404, bukan 500', async () => {
  const invite = await get('/api/invites/not-a-real-token-xxxxxxxxxxxxxxxxxxxxxx');
  check('undangan palsu → 404', invite.res.status === 404, String(invite.res.status));
  const card = await get(`/api/share/${RANDOM_UUID}/og`);
  check('kartu share blend acak → 404', card.res.status === 404, String(card.res.status));
  const profile = await get('/api/u/this_user_does_not_exist_9');
  check('profil publik yang nggak ada → 404', profile.res.status === 404, String(profile.res.status));
});

await step('open redirect di /auth/confirm', async () => {
  const { res } = await get('/auth/confirm?next=//evil.example/x');
  const loc = res.headers.get('location') ?? '';
  const target = loc ? new URL(loc, base) : null;
  check('/auth/confirm?next=//evil tetap di situs sendiri', Boolean(target && target.origin === new URL(base).origin), loc);
});

await step('ops & cron butuh secret', async () => {
  // Sengaja balik 404 (bukan 401) biar endpoint-nya nggak keliatan ada.
  const ops = await get('/api/ops/summary');
  check('/api/ops/summary tanpa secret → 404', ops.res.status === 404, String(ops.res.status));
  const cron = await get('/api/cron/cleanup');
  check('/api/cron/cleanup tanpa secret → ditolak', [401, 404].includes(cron.res.status), String(cron.res.status));
});

await step('aset brand', async () => {
  for (const path of ['/manifest.webmanifest', '/icons/icon-192.png', '/og/movieblend-og.png']) {
    const { res } = await get(path);
    check(`${path} 200`, res.status === 200, String(res.status));
  }
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} lolos`);
process.exit(failed.length ? 1 : 0);
