/**
 * Alur penuh di staging/lokal, lewat API beneran (bukan mock):
 *   pnpm flow <baseUrl> [--out <folder>]
 * 1. Bikin 2 user tes (@example.test) + film buatan (id 990.000.000+, udah "lengkap", jadi nggak butuh TMDB).
 * 2. Username diset lewat fungsi server yang sama dengan verifikasi MB-XXXX.
 * 3. Import tontonan lewat POST /api/import/watches.
 * 4. A bikin undangan -> B buka undangan -> B setuju -> dua-duanya buka hasil.
 * 5. Versi publik -> render 4 kartu share (PNG disimpan ke --out kalau dikasih).
 * 6. Ekspor data A -> A hapus akun -> blend ikut hilang buat B.
 * Semua user + film buatan dihapus lagi di akhir. Nggak bisa diarahkan ke produksi.
 * Env sama dengan scripts/attack.ts. Target tanpa TURNSTILE_SECRET_KEY (lokal) atau pakai secret uji.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

const arg = process.argv[2]?.replace(/\/$/, '');
if (!arg || !/^https?:\/\//.test(arg)) {
  console.error('Pakai: pnpm flow <baseUrl> [--out <folder>]');
  process.exit(1);
}
const base: string = arg;
if (/movieblend\.vercel\.app/.test(base)) {
  console.error('Skrip ini nulis film buatan ke katalog. Jangan ke produksi.');
  process.exit(1);
}
const outIndex = process.argv.indexOf('--out');
const outDir = outIndex > 0 ? process.argv[outIndex + 1] : undefined;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const SECRET = process.env.SUPABASE_SECRET_KEY ?? '';
if (!SUPABASE_URL || !PUBLISHABLE || !SECRET) {
  console.error('Butuh NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.');
  process.exit(1);
}
const admin = createClient(SUPABASE_URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });

const FILM_BASE = 990_000_000;
const FILMS = 80;
const TURNSTILE_DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

interface User {
  id: string;
  cookie: string;
}

let failures = 0;
function step(name: string, ok: boolean, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) throw new Error(`gagal: ${name}`);
}

async function makeUser(label: string): Promise<User> {
  const email = `flow-${label}-${randomBytes(4).toString('hex')}@example.test`;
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
  const signIn = await ssr.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`signIn: ${signIn.error.message}`);
  const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  return { id: created.data.user.id, cookie };
}

async function http(path: string, init: RequestInit & { user?: User; json?: unknown } = {}) {
  const headers = new Headers(init.headers);
  if (init.user) headers.set('cookie', init.user.cookie);
  if (init.method && init.method !== 'GET') headers.set('origin', base);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(init.json);
  }
  const start = performance.now();
  const res = await fetch(base + path, { ...init, body, headers, redirect: 'manual' });
  const buffer = Buffer.from(await res.arrayBuffer());
  const ms = Math.round(performance.now() - start);
  let json: Record<string, unknown> = {};
  if ((res.headers.get('content-type') ?? '').includes('json')) json = JSON.parse(buffer.toString('utf8')) as Record<string, unknown>;
  return { status: res.status, json, buffer, ms, headers: res.headers };
}

/** Katalog buatan: 6 genre, 20 sutradara, tahun 1960–2025. Deterministik. */
function seedFilms() {
  const genres = [18, 35, 27, 878, 16, 10749];
  return Array.from({ length: FILMS }, (_, i) => ({
    tmdb_id: FILM_BASE + i,
    title: `Flow Film ${i}`,
    year: 1960 + ((i * 7) % 66),
    original_language: 'en',
    poster_path: null,
    vote_count: 500 + i * 13,
    vote_average: 6 + (i % 4) * 0.5,
    genre_ids: [genres[i % genres.length]!, genres[(i * 5 + 1) % genres.length]!],
    director_ids: [FILM_BASE + (i % 20)],
    director_names: [`Director ${i % 20}`],
    country_codes: ['US'],
    keyword_ids: [FILM_BASE + (i % 30), FILM_BASE + ((i * 3) % 30)],
    company_ids: [],
    runtime: 90 + (i % 50),
    enriched_at: new Date().toISOString(),
  }));
}

/** A nonton 0..54, B nonton 25..79 (irisan 30). Rating mirip di irisan, biar skornya masuk akal. */
function watchesFor(who: 'a' | 'b') {
  const ids = who === 'a' ? range(0, 55) : range(25, 80);
  return ids.map((i) => {
    const taste = 3 + Math.sin(i) * 1.5 + (who === 'b' ? Math.cos(i * 3) * 0.4 : 0);
    return {
      tmdbId: FILM_BASE + i,
      rating: Math.max(0.5, Math.min(5, Math.round(taste * 2) / 2)),
      liked: i % 9 === 0,
      watchedOn: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`,
      watchCount: 1,
    };
  });
}

function range(from: number, to: number) {
  return Array.from({ length: to - from }, (_, i) => from + i);
}

async function main() {
  console.log(`Target: ${base}\n`);
  const seeded = await admin.from('films').upsert(seedFilms());
  if (seeded.error) throw new Error(`seed films: ${seeded.error.message}`);
  const a = await makeUser('a');
  const b = await makeUser('b');
  const suffix = randomBytes(3).toString('hex');
  const users = [a, b];
  try {
    // Verifikasi username: fungsi server yang dipanggil /api/me/letterboxd/verify setelah RSS kebaca.
    for (const [user, name] of [[a, `flowa${suffix}`], [b, `flowb${suffix}`]] as const) {
      const claim = await admin.rpc('claim_letterboxd_username', { p_user: user.id, p_username: name });
      step(`verifikasi username ${name}`, !claim.error, claim.error?.message ?? '');
    }
    const me = await http('/api/me', { user: a });
    step('GET /api/me: username + verified', me.status === 200 && me.json.verified === true, JSON.stringify(me.json).slice(0, 90));

    for (const [user, who] of [[a, 'a'], [b, 'b']] as const) {
      const r = await http('/api/import/watches', { method: 'POST', user, json: { source: 'zip', watches: watchesFor(who) } });
      step(`import tontonan ${who.toUpperCase()}`, r.status === 200, `${r.status} ${r.ms} ms ${JSON.stringify(r.json).slice(0, 80)}`);
    }

    const invite = await http('/api/blends', { method: 'POST', user: a, json: { relationship: 'partner', locale: 'id' }, headers: { 'x-turnstile-token': TURNSTILE_DUMMY_TOKEN } });
    const token = invite.json.token as string | undefined;
    step('A bikin undangan', invite.status === 201 && Boolean(token), `${invite.status} ${invite.ms} ms`);

    const view = await http(`/api/invites/${token}`);
    const inviter = view.json.inviter as { username?: string; verified?: boolean } | undefined;
    step('undangan kebuka tanpa login, tanpa data film', view.status === 200 && view.json.state === 'pending' && inviter?.verified === true && !('watches' in view.json), JSON.stringify(view.json).slice(0, 90));

    const early = await http(`/api/blends/${invite.json.id}`, { user: b });
    step('B belum bisa baca blend sebelum setuju', early.status === 404, String(early.status));

    const accept = await http(`/api/invites/${token}/accept`, { method: 'POST', user: b, json: { relationship: 'partner' } });
    const blendId = accept.json.blendId as string | undefined;
    step('B setuju (partner): skor langsung balik buat reveal', accept.status === 200 && Boolean(blendId) && typeof accept.json.score === 'number', `${accept.status} ${accept.ms} ms, skor ${accept.json.score}`);

    for (const [user, who] of [[a, 'A'], [b, 'B']] as const) {
      const r = await http(`/api/blends/${blendId}?locale=id`, { user });
      const result = r.json.result as { score?: number; relationship?: string } | undefined;
      step(
        `${who} buka hasil`,
        r.status === 200 && typeof result?.score === 'number' && typeof r.json.shelvesPending === 'boolean',
        `${r.status} ${r.ms} ms, skor ${result?.score}, ${result?.relationship}, you=${r.json.you}, rak pending=${r.json.shelvesPending}`,
      );
    }

    const choice = { public: true, hideRatings: true, hideUsernames: false };
    const shareA = await http(`/api/blends/${blendId}/share`, { method: 'POST', user: a, json: choice });
    step('A milih publik (B belum)', shareA.status === 200 && (shareA.json.share as { public?: boolean }).public === false, JSON.stringify(shareA.json));
    const early2 = await http(`/api/share/${blendId}/og`);
    step('kartu publik masih 404 sebelum B setuju', early2.status === 404, String(early2.status));
    const shareB = await http(`/api/blends/${blendId}/share`, { method: 'POST', user: b, json: choice });
    step('B juga setuju -> publik', shareB.status === 200 && (shareB.json.share as { public?: boolean }).public === true, JSON.stringify(shareB.json));
    const junk = await http(`/api/share/${blendId}/og?v=123`);
    step('query asing di kartu share ditolak (nggak bisa ngelewatin cache)', junk.status === 404, String(junk.status));
    if (outDir) mkdirSync(outDir, { recursive: true });
    for (const format of ['story', 'post', 'x', 'og']) {
      const card = await http(`/api/share/${blendId}/${format}?locale=id`);
      const isPng = card.buffer.subarray(1, 4).toString('latin1') === 'PNG';
      step(`kartu share ${format}`, card.status === 200 && isPng, `${card.status} ${card.ms} ms ${Math.round(card.buffer.length / 1024)} KB`);
      if (outDir) writeFileSync(join(outDir, `flow-${format}.png`), card.buffer);
    }

    const exported = await http('/api/me/export', { user: a });
    const blends = exported.json.blends as unknown[] | undefined;
    const watches = exported.json.watches as unknown[] | undefined;
    step('ekspor data A', exported.status === 200 && watches?.length === 55 && blends?.length === 1, `${exported.status}, ${watches?.length} tontonan, ${blends?.length} blend`);

    const gone = await http('/api/me', { method: 'DELETE', user: a, json: { confirm: 'delete-my-account' } });
    step('A hapus akun', gone.status === 204, String(gone.status));
    const after = await http(`/api/blends/${blendId}`, { user: b });
    step('blend ikut hilang buat B', after.status === 404, String(after.status));
  } finally {
    for (const user of users) await admin.auth.admin.deleteUser(user.id).catch(() => undefined);
    await admin.from('films').delete().gte('tmdb_id', FILM_BASE).lt('tmdb_id', FILM_BASE + FILMS);
  }
  console.log(failures ? `\n${failures} langkah gagal.` : '\nAlur penuh lolos.');
}

main().catch((error) => {
  console.error((error as Error).message);
  admin.from('films').delete().gte('tmdb_id', FILM_BASE).lt('tmdb_id', FILM_BASE + FILMS).then(() => process.exit(1));
});
