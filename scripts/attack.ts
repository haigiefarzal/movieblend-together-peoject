/**
 * "Serang aplikasi sendiri" ke deploy beneran (staging dulu, produksi cuma H-1 dengan izin):
 *   pnpm attack <baseUrl>
 * Env (dari .env.local proyek yang SAMA dengan deploy itu): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * SUPABASE_SECRET_KEY. Bikin 2 user tes sementara (email @example.test), nyerang, lalu dihapus lagi.
 * Turnstile: deploy target harus pakai secret uji Cloudflare (staging) supaya langkah "bikin undangan" jalan.
 * Target tanpa TURNSTILE_SECRET_KEY (lokal, captcha dilewati): tambah --no-turnstile, cek "tanpa token" dilewati.
 *
 * Tiap baris = satu serangan yang HARUS gagal. Keluar kode 1 kalau ada yang tembus.
 */
import { randomBytes } from 'node:crypto';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { LIMITS } from '../lib/security/limits';

const TURNSTILE_DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

const arg = process.argv[2]?.replace(/\/$/, '');
if (!arg || !/^https?:\/\//.test(arg)) {
  console.error('Pakai: pnpm attack <baseUrl> (mis. http://localhost:3000)');
  process.exit(1);
}
const base: string = arg;
const NO_TURNSTILE = process.argv.includes('--no-turnstile');
if (/movieblend\.vercel\.app/.test(base) && !process.argv.includes('--i-know-this-is-prod')) {
  console.error('Ini produksi. Jalanin cuma H-1 dengan izin, tambah --i-know-this-is-prod.');
  process.exit(1);
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const SECRET = process.env.SUPABASE_SECRET_KEY ?? '';
if (!SUPABASE_URL || !PUBLISHABLE || !SECRET) {
  console.error('Butuh NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY (proyek yang sama dengan deploy).');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });

interface TestUser {
  id: string;
  email: string;
  cookie: string;
  db: SupabaseClient;
}

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, ok: boolean, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `  (${detail})` : ''}`);
}

/** Sesi user dalam bentuk cookie yang dibaca server Next (@supabase/ssr), plus client PostgREST pakai JWT-nya. */
async function makeUser(label: string): Promise<TestUser> {
  const email = `attack-${label}-${randomBytes(4).toString('hex')}@example.test`;
  const password = randomBytes(24).toString('base64url');
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(`createUser: ${created.error?.message}`);
  const jar = new Map<string, string>();
  const ssr = createServerClient(SUPABASE_URL, PUBLISHABLE, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const signedIn = await ssr.auth.signInWithPassword({ email, password });
  if (signedIn.error || !signedIn.data.session) throw new Error(`signIn: ${signedIn.error?.message}`);
  const token = signedIn.data.session.access_token;
  const db = createClient(SUPABASE_URL, PUBLISHABLE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  return { id: created.data.user.id, email, cookie: [...jar].map(([n, v]) => `${n}=${v}`).join('; '), db };
}

async function http(path: string, init: RequestInit & { user?: TestUser; origin?: string | null } = {}) {
  const headers = new Headers(init.headers);
  if (init.user) headers.set('cookie', init.user.cookie);
  if (init.origin !== null && init.method && init.method !== 'GET') headers.set('origin', init.origin ?? base);
  const res = await fetch(base + path, { ...init, headers, redirect: 'manual' });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // bukan JSON
  }
  return { status: res.status, headers: res.headers, body: body as Record<string, unknown> };
}

const denied = (r: { error: unknown; data?: unknown; count?: number | null }) =>
  Boolean(r.error) || (Array.isArray(r.data) && r.data.length === 0) || r.count === 0;

async function main() {
  console.log(`Target: ${base}\n`);
  const a = await makeUser('a');
  const b = await makeUser('b');
  try {
    // 1. Tanpa login.
    for (const [method, path] of [
      ['GET', '/api/me'],
      ['GET', '/api/me/export'],
      ['DELETE', '/api/me'],
      ['POST', '/api/blends'],
      ['GET', '/api/me/items'],
      ['POST', '/api/import/rss'],
      ['POST', '/api/me/letterboxd/claim'],
    ] as const) {
      const r = await http(path, { method, body: method === 'GET' ? undefined : '{}' });
      check(`tanpa login ${method} ${path} -> 401`, r.status === 401, String(r.status));
    }

    // 2. CSRF: Origin asing / Origin null.
    const evil = await http('/api/blends', { method: 'POST', user: a, origin: 'https://evil.example', body: JSON.stringify({ relationship: 'bestie', locale: 'en' }) });
    check('POST dari Origin asing -> 403 bad_origin', evil.status === 403 && evil.body?.error === 'bad_origin', String(evil.status));
    const nullOrigin = await http('/api/me', { method: 'DELETE', user: a, origin: 'null', body: JSON.stringify({ confirm: 'delete-my-account' }) });
    check('DELETE /api/me dengan Origin null -> 403', nullOrigin.status === 403, String(nullOrigin.status));

    // 3. Body raksasa.
    const huge = await http('/api/import/watches', { method: 'POST', user: a, body: 'x'.repeat(3 * 1024 * 1024), headers: { 'content-type': 'application/json' } });
    check('body 3 MB -> 413', huge.status === 413, String(huge.status));

    // 4. Undangan A, lalu B coba IDOR.
    const invite = await http('/api/blends', {
      method: 'POST',
      user: a,
      body: JSON.stringify({ relationship: 'bestie', locale: 'en' }),
      headers: { 'content-type': 'application/json', 'x-turnstile-token': TURNSTILE_DUMMY_TOKEN },
    });
    const blendId = typeof invite.body?.id === 'string' ? invite.body.id : null;
    check('A bisa bikin undangan (setup)', invite.status === 201 || invite.status === 200, `${invite.status} ${JSON.stringify(invite.body).slice(0, 80)}`);
    if (blendId) {
      const peek = await http(`/api/blends/${blendId}`, { user: b });
      check('B baca blend A -> 404', peek.status === 404, String(peek.status));
      const del = await http(`/api/blends/${blendId}`, { method: 'DELETE', user: b });
      check('B hapus blend A -> 404', del.status === 404, String(del.status));
      const share = await http(`/api/blends/${blendId}/share`, { method: 'POST', user: b, body: JSON.stringify({ public: true, hideRatings: true, hideUsernames: false }), headers: { 'content-type': 'application/json' } });
      check('B nyalain share blend A -> 404', share.status === 404, String(share.status));
      const card = await http(`/api/share/${blendId}/og`);
      check('kartu share blend yang belum publik -> 404', card.status === 404, String(card.status));
      if (NO_TURNSTILE) console.log('⏭️  bikin undangan tanpa token Turnstile: dilewati (--no-turnstile)');
      else {
        const noCaptcha = await http('/api/blends', { method: 'POST', user: a, body: JSON.stringify({ relationship: 'bestie', locale: 'en' }), headers: { 'content-type': 'application/json' } });
        check('bikin undangan tanpa token Turnstile -> 403', noCaptcha.status === 403, String(noCaptcha.status));
      }
    }

    // 5. Tulis langsung ke Supabase pakai JWT B (lewatin API).
    const item = await b.db.from('items').select('id').limit(1).single();
    const attacks: [string, () => PromiseLike<{ error: unknown; data?: unknown; count?: number | null }>][] = [
      ['insert entitlements', () => b.db.from('entitlements').insert({ user_id: b.id, sku: 'x', provider: 'polar', provider_order_id: 'o', provider_event_id: 'e' }).select()],
      ['insert inventory', () => b.db.from('inventory').insert({ user_id: b.id, item_id: item.data?.id }).select()],
      ['insert blends', () => b.db.from('blends').insert({ inviter_id: b.id, token_hash: '0'.repeat(64), expires_at: new Date().toISOString(), inviter_relationship: 'bestie' }).select()],
      ['update profiles.username', () => b.db.from('profiles').update({ username: 'pwned' }).eq('id', b.id).select()],
      ['update profiles.verified', () => b.db.from('profiles').update({ verified: true }).eq('id', b.id).select()],
      ['update profiles.loadout', () => b.db.from('profiles').update({ loadout: { hair: 'x' } }).eq('id', b.id).select()],
      ['insert letterboxd_claims', () => b.db.from('letterboxd_claims').insert({ user_id: b.id, username: 'x', code: 'MB-2345', expires_at: new Date(Date.now() + 1e9).toISOString() }).select()],
      ['baca watches A', () => b.db.from('watches').select('tmdb_id').eq('user_id', a.id)],
      ['baca profil A', () => b.db.from('profiles').select('id').eq('id', a.id)],
      ['baca blends A', () => b.db.from('blends').select('id').eq('inviter_id', a.id)],
      ['baca ops_events', () => b.db.from('ops_events').select('id').limit(1)],
      ['baca events', () => b.db.from('events').select('id').limit(1)],
      ['baca rate_limits', () => b.db.from('rate_limits').select('key').limit(1)],
      ['rpc claim_letterboxd_username', () => b.db.rpc('claim_letterboxd_username', { p_user: b.id, p_username: 'pwned' })],
      ['rpc billing_grant', () => b.db.rpc('billing_grant', { p_event_id: 'e', p_type: 'order.paid', p_user: b.id, p_polar_product: 'x', p_order: 'o' })],
      ['rpc rate_limit_hit', () => b.db.rpc('rate_limit_hit', { p_key: 'x', p_limit: 1000, p_window_seconds: 1 })],
      ['rpc cleanup_expired', () => b.db.rpc('cleanup_expired')],
    ];
    for (const [name, run] of attacks) {
      const r = await run();
      const code = (r.error as { code?: string } | null)?.code;
      // RPC harus ditolak karena hak akses (42501), bukan karena salah nama parameter (PGRST202) yang bikin tes bohong.
      const ok = name.startsWith('rpc ') ? code === '42501' : denied(r);
      check(`PostgREST pakai JWT B: ${name} ditolak`, ok, code ?? (r.error ? 'error' : 'kosong'));
    }
    // WebP (tipe yang diizinin bucket pfp), biar yang nolak beneran RLS, bukan filter tipe file.
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1a, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c]);
    for (const bucket of ['pfp', 'premium']) {
      const up = await b.db.storage.from(bucket).upload(`${b.id}/attack.webp`, webp, { contentType: 'image/webp' });
      const byRls = /row-level security|unauthorized|403/i.test(`${up.error?.message} ${(up.error as { statusCode?: string } | null)?.statusCode ?? ''}`);
      check(`upload langsung ke bucket ${bucket} ditolak RLS`, Boolean(up.error) && byRls, up.error?.message ?? 'TEMBUS');
    }

    // 6. Webhook palsu, cron/ops tanpa secret.
    const hook = await http('/api/billing/webhook', { method: 'POST', origin: null, body: JSON.stringify({ type: 'order.paid', data: {} }), headers: { 'webhook-id': 'x', 'webhook-timestamp': String(Math.floor(Date.now() / 1000)), 'webhook-signature': 'v1,AAAA' } });
    check('webhook tanda tangan palsu -> ditolak (4xx)', hook.status >= 400 && hook.status < 500, String(hook.status));
    const cron = await http('/api/cron/cleanup');
    check('cron tanpa secret -> ditolak', cron.status === 401 || cron.status === 404, String(cron.status));
    const ops = await http('/api/ops/summary', { headers: { authorization: 'Bearer salah-salah-salah-salah' } });
    check('ops/summary secret salah -> 404', ops.status === 404, String(ops.status));

    // 7. Brute force token undangan -> kena 429 (LIMITS.inviteView per IP per 10 menit).
    let limited = false;
    for (let i = 0; i < LIMITS.inviteView.max + 15 && !limited; i++) {
      const r = await http(`/api/invites/${randomBytes(32).toString('base64url')}`);
      if (r.status === 429) limited = true;
    }
    check('nebak token undangan berkali-kali -> 429', limited);

    // 8. Open redirect.
    for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example']) {
      const r = await http(`/auth/confirm?next=${encodeURIComponent(next)}`);
      const location = r.headers.get('location') ?? '';
      const target = location ? new URL(location, base) : null;
      check(`auth/confirm next=${next} tetap di situs sendiri`, !target || target.origin === new URL(base).origin, location);
    }

    // 9. Header keamanan.
    const home = await fetch(`${base}/en`);
    const csp = home.headers.get('content-security-policy') ?? '';
    check('CSP ada, frame-ancestors none, tanpa unsafe-eval', csp.includes("frame-ancestors 'none'") && !csp.includes("'unsafe-eval'"), csp.slice(0, 60));
    check('X-Frame-Options DENY', home.headers.get('x-frame-options') === 'DENY');
    check('nosniff', home.headers.get('x-content-type-options') === 'nosniff');
    const invitePage = await fetch(`${base}/en/invite/${randomBytes(32).toString('base64url')}`);
    check('halaman undangan noindex + no-referrer', /noindex/.test(invitePage.headers.get('x-robots-tag') ?? '') && invitePage.headers.get('referrer-policy') === 'no-referrer');

    // 10. Hapus akun beneran ngehapus.
    const gone = await http('/api/me', { method: 'DELETE', user: b, body: JSON.stringify({ confirm: 'delete-my-account' }), headers: { 'content-type': 'application/json' } });
    const lookup = await admin.auth.admin.getUserById(b.id);
    const profile = await admin.from('profiles').select('id').eq('id', b.id).maybeSingle();
    const after = await http('/api/me', { user: b });
    check(
      'DELETE /api/me ngehapus user Auth + profil, sesi lama nggak kepake lagi',
      gone.status === 204 && !lookup.data.user && !profile.data && after.status === 401,
      `${gone.status}, auth ${lookup.data.user ? 'masih ada' : 'hilang'}, profil ${profile.data ? 'masih ada' : 'hilang'}, sesi ${after.status}`,
    );
  } finally {
    for (const user of [a, b]) await admin.auth.admin.deleteUser(user.id).catch(() => undefined);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} lolos.${failed.length ? ` ${failed.length} TEMBUS/GAGAL.` : ''}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
