import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * "Serang diri" di level database (docs/security.md): bukan ngetes satu fitur, tapi ngecek SELURUH schema
 * `public` sekaligus, jadi tabel/fungsi baru yang lupa dikunci langsung ketahuan.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;

const A = '00000000-0000-4000-8000-0000000000a1';
const B = '00000000-0000-4000-8000-0000000000b1';
const BLEND = '00000000-0000-4000-8000-00000000b1e0';
const DENIED = '42501';

/** Tabel yang boleh dibaca tanpa login (katalog publik). Sisanya anon nggak punya hak apa pun. */
const ANON_READABLE = ['film_texts', 'films', 'items', 'products'];

/** Satu-satunya tulis langsung dari client. Sisanya lewat server (service role) atau RPC yang ngecek sendiri. */
const CLIENT_WRITES: Record<string, Record<string, string[]>> = {
  watches: {
    INSERT: ['letterboxd_title', 'liked', 'rating', 'source', 'tmdb_id', 'updated_at', 'user_id', 'watch_count', 'watched_on'],
    UPDATE: ['letterboxd_title', 'liked', 'rating', 'source', 'tmdb_id', 'updated_at', 'user_id', 'watch_count', 'watched_on'],
    DELETE: ['*'],
  },
  profiles: { UPDATE: ['locale', 'privacy', 'region', 'signature_color', 'time_zone'] },
};

/** RPC yang memang dipanggil client (ngecek auth.uid() + inventori di dalam). */
const CLIENT_RPC = ['equip_item', 'set_skin_tone'];

const hash = (n: number) => n.toString(16).padStart(64, '0');

type Query = (sql: string, params?: unknown[]) => Promise<pg.QueryResult>;

/** Satu percobaan serangan di dalam savepoint sendiri, biar error-nya nggak ngebatalin percobaan berikutnya. */
async function attempt(q: Query, run: () => Promise<unknown>): Promise<string | null> {
  await q('savepoint attack');
  const code = await errorCode(run);
  await q(code ? 'rollback to savepoint attack' : 'release savepoint attack');
  return code;
}

describe.skipIf(!url)('serang diri: seluruh schema public', () => {
  const db = new pg.Client({ connectionString: url });
  const sql = async (text: string, params?: unknown[]) => (await db.query(text, params)).rows;

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query("insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')", [A, B]);
    // Data milik A di semua tabel yang punya pemilik (ditulis superuser = "server").
    await db.query("insert into public.films (tmdb_id, title, year, poster_path) values (496243, 'Parasite', 2019, '/p.jpg')");
    await db.query("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, 496243, 4.5, 'zip')", [A]);
    await db.query(
      `insert into public.blends (id, inviter_id, token_hash, expires_at, inviter_relationship) values ($1, $2, $3, now() + interval '7 days', 'bestie')`,
      [BLEND, A, hash(1)],
    );
    await db.query(`insert into public.blend_shelves (blend_id, shelves) values ($1, '{}')`, [BLEND]);
    const [item] = await sql("select id from public.items where active order by slug limit 1");
    await db.query('insert into public.inventory (user_id, item_id) values ($1, $2)', [A, item.id]);
    await db.query("insert into public.products (sku, item_id, active) values ('attack-sku', $1, true)", [item.id]);
    await db.query(
      "insert into public.entitlements (user_id, sku, provider, provider_order_id, provider_event_id) values ($1, 'attack-sku', 'polar', 'ord_1', 'evt_1')",
      [A],
    );
    await db.query("insert into public.webhook_events (provider, event_id, type) values ('polar', 'evt_1', 'order.paid')");
    await db.query(
      "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'alice', 'MB-7K2P', now() + interval '2 hours')",
      [A],
    );
    await db.query("insert into public.ops_events (level, source, message) values ('error', 'api.blends', 'boom')");
    await db.query("insert into public.events (name, user_id) values ('import_done', $1)", [A]);
    await db.query("select * from public.rate_limit_hit('login:abc', 5, 600)");
  });

  afterAll(async () => {
    await db.end();
  });

  describe('struktur', () => {
    it('RLS nyala di SEMUA tabel public', async () => {
      const rows = await sql(
        "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
      );
      expect(rows).toEqual([]);
    });

    it('view public pakai security_invoker dan nggak di-grant ke client', async () => {
      const rows = await sql(
        `select c.relname,
                coalesce(c.reloptions::text[] @> array['security_invoker=true'], false) as invoker,
                has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select') as readable
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind in ('v', 'm')`,
      );
      for (const row of rows) expect(row, row.relname).toMatchObject({ invoker: true, readable: false });
    });

    it('anon cuma bisa SELECT katalog publik, nggak bisa nulis apa pun', async () => {
      const rows = await sql(
        `select c.relname, p.priv
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) as p(priv)
         where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
           and (has_table_privilege('anon', c.oid, p.priv)
                or (p.priv in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') and has_any_column_privilege('anon', c.oid, p.priv)))
         order by 1, 2`,
      );
      expect(rows).toEqual(ANON_READABLE.map((relname) => ({ relname, priv: 'SELECT' })));
    });

    it('authenticated cuma bisa nulis kolom yang memang dibolehin', async () => {
      const tableWrites = await sql(
        `select c.relname, p.priv
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         cross join unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'TRIGGER', 'REFERENCES']) as p(priv)
         where n.nspname = 'public' and c.relkind = 'r'
           and (has_table_privilege('authenticated', c.oid, p.priv)
                or (p.priv in ('INSERT', 'UPDATE', 'REFERENCES') and has_any_column_privilege('authenticated', c.oid, p.priv)))
         order by 1, 2`,
      );
      const expected = Object.entries(CLIENT_WRITES)
        .flatMap(([relname, privs]) => Object.keys(privs).map((priv) => ({ relname, priv })))
        .sort((x, y) => x.relname.localeCompare(y.relname) || x.priv.localeCompare(y.priv));
      expect(tableWrites).toEqual(expected);

      for (const [table, privs] of Object.entries(CLIENT_WRITES)) {
        for (const [priv, columns] of Object.entries(privs)) {
          if (priv === 'DELETE') continue;
          const cols = await sql(
            `select a.attname from pg_attribute a
             where a.attrelid = ('public.' || $1)::regclass and a.attnum > 0 and not a.attisdropped
               and has_column_privilege('authenticated', a.attrelid, a.attnum, $2)
             order by 1`,
            [table, priv],
          );
          expect(cols.map((c) => c.attname), `${table}.${priv}`).toEqual(columns);
        }
      }
    });

    it('policy cuma buat role anon/authenticated, dan anon cuma SELECT', async () => {
      const rows = await sql("select tablename, policyname, cmd, roles::text[] as roles from pg_policies where schemaname = 'public'");
      for (const row of rows) {
        for (const role of row.roles as string[]) expect(['anon', 'authenticated'], `${row.tablename}: ${row.policyname}`).toContain(role);
        if ((row.roles as string[]).includes('anon')) expect(row.cmd, `${row.tablename}: ${row.policyname}`).toBe('SELECT');
      }
    });

    it('semua fungsi SECURITY DEFINER ngunci search_path', async () => {
      const rows = await sql(
        `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosecdef
           and not coalesce(p.proconfig @> array['search_path=""'] or p.proconfig @> array['search_path='], false)`,
      );
      expect(rows).toEqual([]);
    });

    it('fungsi SECURITY DEFINER nggak bisa dipanggil anon; authenticated cuma RPC resmi', async () => {
      const rows = await sql(
        `select p.proname,
                has_function_privilege('anon', p.oid, 'execute') as anon,
                has_function_privilege('authenticated', p.oid, 'execute') as auth
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosecdef order by 1`,
      );
      expect(rows.length).toBeGreaterThan(5);
      for (const row of rows) {
        expect(row.anon, row.proname).toBe(false);
        expect(row.auth, row.proname).toBe(CLIENT_RPC.includes(row.proname));
      }
    });
  });

  describe('anon (tanpa login)', () => {
    const tables = ['profiles', 'watches', 'blends', 'blend_shelves', 'inventory', 'entitlements', 'webhook_events', 'letterboxd_claims', 'ops_events', 'events', 'rate_limits', 'film_matches'];

    it.each(tables)('nggak bisa baca %s', async (table) => {
      expect(await as(db, 'anon', null, (q) => errorCode(() => q(`select * from public.${table}`)))).toBe(DENIED);
    });

    it.each(['rate_limit_hit(\'x\', 1, 60)', 'ops_summary(15)', 'cleanup_expired()', `claim_letterboxd_username('${B}', 'alice')`])(
      'nggak bisa manggil %s',
      async (call) => {
        expect(await as(db, 'anon', null, (q) => errorCode(() => q(`select public.${call}`)))).toBe(DENIED);
      },
    );
  });

  describe('user lain (B nyerang data A)', () => {
    it('nggak lihat satu baris pun punya A', async () => {
      const seen = await as(db, 'authenticated', B, async (q) => ({
        profiles: (await q('select id from public.profiles where id = $1', [A])).rowCount,
        watches: (await q('select 1 from public.watches where user_id = $1', [A])).rowCount,
        blends: (await q('select 1 from public.blends where inviter_id = $1', [A])).rowCount,
        shelves: (await q('select 1 from public.blend_shelves')).rowCount,
        inventory: (await q('select 1 from public.inventory where user_id = $1', [A])).rowCount,
        entitlements: (await q('select 1 from public.entitlements where user_id = $1', [A])).rowCount,
        claims: (await q('select 1 from public.letterboxd_claims where user_id = $1', [A])).rowCount,
      }));
      expect(seen).toEqual({ profiles: 0, watches: 0, blends: 0, shelves: 0, inventory: 0, entitlements: 0, claims: 0 });
    });

    it.each(['webhook_events', 'ops_events', 'events', 'rate_limits', 'film_matches'])('tabel server %s tertutup', async (table) => {
      expect(await as(db, 'authenticated', B, (q) => errorCode(() => q(`select * from public.${table}`)))).toBe(DENIED);
    });

    it('update/delete punya A = 0 baris atau ditolak', async () => {
      const result = await as(db, 'authenticated', B, async (q) => ({
        watchUpdate: (await q('update public.watches set rating = 0.5 where user_id = $1', [A])).rowCount,
        watchDelete: (await q('delete from public.watches where user_id = $1', [A])).rowCount,
        profile: (await q("update public.profiles set region = 'US' where id = $1", [A])).rowCount,
      }));
      expect(result).toEqual({ watchUpdate: 0, watchDelete: 0, profile: 0 });

      const denied = await as(db, 'authenticated', B, async (q) => [
        await attempt(q, () => q("update public.blends set status = 'accepted' where id = $1", [BLEND])),
        await attempt(q, () => q('delete from public.blends where id = $1', [BLEND])),
        await attempt(q, () => q("update public.blend_shelves set shelves = '{}' where blend_id = $1", [BLEND])),
        await attempt(q, () => q('delete from public.inventory where user_id = $1', [A])),
        await attempt(q, () => q("update public.entitlements set status = 'revoked' where user_id = $1", [A])),
        await attempt(q, () => q('delete from public.letterboxd_claims where user_id = $1', [A])),
        await attempt(q, () => q('delete from public.events')),
      ]);
      expect(denied).toEqual(Array(denied.length).fill(DENIED));
    });

    it('nyamar jadi A pas insert ditolak', async () => {
      const codes = await as(db, 'authenticated', B, async (q) => ({
        watch: await attempt(q, () => q("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, 496243, 1, 'zip')", [A])),
        moveOwnWatch: await attempt(q, async () => {
          await q("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, 496243, 1, 'zip')", [B]);
          await q('update public.watches set user_id = $1 where user_id = $2', [A, B]);
        }),
        inventory: await attempt(q, () => q('insert into public.inventory (user_id, item_id) select $1, id from public.items limit 1', [B])),
        entitlement: await attempt(q, () =>
          q("insert into public.entitlements (user_id, sku, provider, provider_order_id, provider_event_id) values ($1, 'attack-sku', 'polar', 'x', 'y')", [B]),
        ),
        blend: await attempt(q, () =>
          q(`insert into public.blends (inviter_id, token_hash, expires_at, inviter_relationship) values ($1, '${hash(9)}', now(), 'bestie')`, [B]),
        ),
        claim: await attempt(q, () =>
          q("insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'bob', 'MB-2222', now())", [B]),
        ),
        event: await attempt(q, () => q("insert into public.events (name, user_id) values ('purchase', $1)", [B])),
        webhook: await attempt(q, () => q("insert into public.webhook_events (provider, event_id, type) values ('polar', 'fake', 'order.paid')")),
      }));
      expect(codes).toEqual({
        watch: DENIED,
        moveOwnWatch: DENIED,
        inventory: DENIED,
        entitlement: DENIED,
        blend: DENIED,
        claim: DENIED,
        event: DENIED,
        webhook: DENIED,
      });
    });

    it('nggak bisa ngasih diri sendiri status/username', async () => {
      const codes = await as(db, 'authenticated', B, async (q) => [
        await attempt(q, () => q("update public.profiles set username = 'alice' where id = $1", [B])),
        await attempt(q, () => q('update public.profiles set verified = true where id = $1', [B])),
        await attempt(q, () => q('update public.profiles set verified_at = now() where id = $1', [B])),
        await attempt(q, () => q("update public.profiles set loadout = '{}' where id = $1", [B])),
        await attempt(q, () => q('update public.profiles set is_adult = true where id = $1', [B])),
        await attempt(q, () => q(`select public.claim_letterboxd_username('${B}', 'alice')`)),
        await attempt(q, () => q("select * from public.rate_limit_hit('login:x', 1000, 1)")),
        await attempt(q, () => q('select public.cleanup_expired()')),
        await attempt(q, () => q("select public.billing_grant('polar', 'evt', $1, 'attack-sku', 'ord')", [B])),
      ]);
      expect(codes).toEqual(Array(codes.length).fill(DENIED));
    });
  });
});
