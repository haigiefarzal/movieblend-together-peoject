import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Hari 12–13: verifikasi username Letterboxd, rate limit, log/analitik, retensi data.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;

const A = '00000000-0000-4000-8000-0000000000a2';
const B = '00000000-0000-4000-8000-0000000000b2';
const C = '00000000-0000-4000-8000-0000000000c2';
const DENIED = '42501';
const CHECK = '23514';

describe.skipIf(!url)('verifikasi username, rate limit, retensi', () => {
  const db = new pg.Client({ connectionString: url });
  const sql = async (text: string, params?: unknown[]) => (await db.query(text, params)).rows;

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query(
      "insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com'), ($3, 'c@example.com')",
      [A, B, C],
    );
  });

  afterAll(async () => {
    await db.end();
  });

  describe('username Letterboxd', () => {
    it('username wajib terverifikasi (constraint, juga buat server)', async () => {
      expect(await errorCode(() => db.query("update public.profiles set username = 'sneaky' where id = $1", [A]))).toBe(CHECK);
    });

    it('claim_letterboxd_username: set username + verified + verified_at, klaim dihapus', async () => {
      await db.query(
        "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'Alice_01', 'MB-7K2P', now() + interval '2 hours')",
        [A],
      );
      await as(db, 'service_role', null, (q) => q("select public.claim_letterboxd_username($1, 'Alice_01')", [A]), { commit: true });
      const [profile] = await sql('select username, verified, verified_at is not null as stamped from public.profiles where id = $1', [A]);
      expect(profile).toEqual({ username: 'Alice_01', verified: true, stamped: true });
      expect(await sql('select 1 from public.letterboxd_claims where user_id = $1', [A])).toEqual([]);
    });

    it('bukti terbaru menang: username pindah tangan (tanpa beda huruf besar/kecil)', async () => {
      await as(db, 'service_role', null, (q) => q("select public.claim_letterboxd_username($1, 'alice_01')", [B]), { commit: true });
      const rows = await sql('select id, username, verified from public.profiles where id in ($1, $2) order by id', [A, B]);
      expect(rows).toEqual([
        { id: A, username: null, verified: false },
        { id: B, username: 'alice_01', verified: true },
      ]);
    });

    it('username nggak valid / profil nggak ada ditolak', async () => {
      const codes = await as(db, 'service_role', null, async (q) => [
        await errorCode(() => q("select public.claim_letterboxd_username($1, 'bad name')", [C])),
      ]);
      expect(codes).toEqual(['22023']);
      const missing = await as(db, 'service_role', null, (q) =>
        errorCode(() => q("select public.claim_letterboxd_username('00000000-0000-4000-8000-000000000999', 'ghost')")),
      );
      expect(missing).toBe('P0002');
    });

    it('kode klaim harus format MB-XXXX tanpa huruf/angka ambigu', async () => {
      for (const code of ['MB-0000', 'MB-OOOO', 'MB-ab12', 'XX-7K2P', 'MB-7K2P1']) {
        const result = await errorCode(() =>
          db.query("insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'carol', $2, now())", [C, code]),
        );
        expect(result, code).toBe(CHECK);
      }
    });

    it('klaim cuma kebaca pemiliknya, dan nggak bisa diubah client', async () => {
      await db.query(
        "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'carol', 'MB-9QRS', now() + interval '2 hours')",
        [C],
      );
      const own = await as(db, 'authenticated', C, async (q) => (await q('select username, code from public.letterboxd_claims')).rows);
      expect(own).toEqual([{ username: 'carol', code: 'MB-9QRS' }]);
      const other = await as(db, 'authenticated', A, async (q) => (await q('select 1 from public.letterboxd_claims')).rowCount);
      expect(other).toBe(0);
      const update = await as(db, 'authenticated', C, (q) =>
        errorCode(() => q("update public.letterboxd_claims set attempts = 0, expires_at = now() + interval '1 year'")),
      );
      expect(update).toBe(DENIED);
    });

    it('hapus akun ikut hapus klaim (cascade)', async () => {
      await db.query('delete from auth.users where id = $1', [C]);
      expect(await sql('select 1 from public.letterboxd_claims where user_id = $1', [C])).toEqual([]);
    });
  });

  describe('rate_limit_hit', () => {
    const hit = (key: string, limit: number, windowSec = 600) =>
      as(db, 'service_role', null, async (q) => (await q('select allowed, remaining from public.rate_limit_hit($1, $2, $3)', [key, limit, windowSec])).rows[0], {
        commit: true,
      });

    it('lolos sampai batas, lalu ditolak; kunci lain nggak kepengaruh', async () => {
      const results = [];
      for (let i = 0; i < 4; i += 1) results.push(await hit('inviteCreate:subj1', 3));
      expect(results).toEqual([
        { allowed: true, remaining: 2 },
        { allowed: true, remaining: 1 },
        { allowed: true, remaining: 0 },
        { allowed: false, remaining: 0 },
      ]);
      expect(await hit('inviteCreate:subj2', 3)).toEqual({ allowed: true, remaining: 2 });
    });

    it('atomik: 30 hit paralel ke kunci yang sama = tepat sebanyak batas yang lolos', async () => {
      const clients = await Promise.all(
        Array.from({ length: 30 }, async () => {
          const c = new pg.Client({ connectionString: url });
          await c.connect();
          return c;
        }),
      );
      try {
        const verdicts = await Promise.all(
          clients.map(async (c) => (await c.query("select allowed from public.rate_limit_hit('login:race', 10, 600)")).rows[0].allowed as boolean),
        );
        expect(verdicts.filter(Boolean)).toHaveLength(10);
      } finally {
        await Promise.all(clients.map((c) => c.end()));
      }
    });

    it('ops_summary ngitung aturan yang kepicu', async () => {
      const summary = await as(db, 'service_role', null, async (q) => (await q('select public.ops_summary(15) as s')).rows[0].s);
      expect(summary.limited).toMatchObject({ inviteCreate: 1, login: 1 });
    });
  });

  describe('log & analitik', () => {
    it('daftar baru tercatat otomatis (trigger), tanpa email', async () => {
      const rows = await sql("select user_id, props from public.events where name = 'signup' order by at");
      expect(rows.map((r) => r.user_id)).toEqual(expect.arrayContaining([A, B]));
      for (const row of rows) expect(JSON.stringify(row.props)).not.toContain('@');
    });

    it('nama event & ukuran props dibatasi', async () => {
      expect(await errorCode(() => db.query("insert into public.events (name) values ('Bad Name!')"))).toBe(CHECK);
      expect(await errorCode(() => db.query("insert into public.events (name, props) values ('import_done', '[]')"))).toBe(CHECK);
      const big = JSON.stringify({ blob: 'x'.repeat(5000) });
      expect(await errorCode(() => db.query('insert into public.events (name, props) values ($1, $2)', ['import_done', big]))).toBe(CHECK);
    });

    it('event jadi anonim pas akun dihapus', async () => {
      await db.query("insert into public.events (name, user_id) values ('import_done', $1)", [A]);
      await db.query('delete from auth.users where id = $1', [A]);
      const rows = await sql("select user_id from public.events where name = 'import_done'");
      expect(rows).toEqual([{ user_id: null }]);
    });

    it('pesan log dibatasi 500 karakter', async () => {
      expect(
        await errorCode(() => db.query("insert into public.ops_events (level, source, message) values ('error', 'x', $1)", ['m'.repeat(501)])),
      ).toBe(CHECK);
    });
  });

  describe('cleanup_expired (retensi)', () => {
    it('hapus yang lewat masa simpan, sisanya tetap', async () => {
      const hash = (n: number) => n.toString(16).padStart(64, '0');
      await db.query("insert into public.rate_limits (key, window_start, count, max) values ('old:x', now() - interval '3 days', 1, 5), ('new:x', now(), 1, 5)");
      await db.query(
        "insert into public.ops_events (level, source, at) values ('error', 'old', now() - interval '31 days'), ('error', 'new', now())",
      );
      await db.query(
        `insert into public.blends (inviter_id, token_hash, expires_at, inviter_relationship, status) values
           ($1, '${hash(1)}', now() - interval '31 days', 'bestie', 'pending'),
           ($1, '${hash(2)}', now() + interval '7 days', 'bestie', 'pending')`,
        [B],
      );
      await db.query(
        "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'bob', 'MB-2345', now() - interval '1 minute')",
        [B],
      );

      const result = await as(db, 'service_role', null, async (q) => (await q('select public.cleanup_expired() as r')).rows[0].r, { commit: true });
      expect(result).toMatchObject({ rateLimits: 1, claims: 1, invites: 1, opsEvents: 1 });

      expect(await sql("select key from public.rate_limits where key like '%:x'")).toEqual([{ key: 'new:x' }]);
      expect(await sql("select source from public.ops_events where source in ('old', 'new')")).toEqual([{ source: 'new' }]);
      expect(await sql('select token_hash from public.blends where inviter_id = $1', [B])).toEqual([{ token_hash: hash(2) }]);
    });
  });
});
