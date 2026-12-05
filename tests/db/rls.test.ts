import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Tes RLS & IDOR untuk supabase/migrations. Butuh Postgres biasa (lokal atau service di CI):
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 * Database di URL itu DIKOSONGKAN tiap run. Jangan arahkan ke database Supabase asli.
 */
const url = process.env.DATABASE_URL;

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const FILM = 496243; // Parasite
const FILM_2 = 129; // Spirited Away

// 42501 = insufficient_privilege (termasuk pelanggaran policy RLS saat insert/update).
const DENIED = '42501';

describe.skipIf(!url)('RLS: default tolak, cuma pemilik yang bisa akses datanya', () => {
  const db = new pg.Client({ connectionString: url });

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query("insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')", [A, B]);
    await db.query(
      "insert into public.films (tmdb_id, title, year) values ($1, 'Parasite', 2019), ($2, 'Spirited Away', 2001)",
      [FILM, FILM_2],
    );
    await db.query(
      "insert into public.watches (user_id, tmdb_id, rating, source) values ($1, $2, 4.5, 'zip'), ($3, $2, 3, 'rss')",
      [A, FILM, B],
    );
  });

  afterAll(async () => {
    await db.end();
  });

  it('semua tabel di schema public punya RLS aktif', async () => {
    const { rows } = await db.query(
      "select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
    );
    expect(rows).toEqual([]);
  });

  it('daftar akun bikin baris profil otomatis dengan default aman', async () => {
    const { rows } = await db.query('select id, verified, is_adult, privacy from public.profiles order by id');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: A, verified: false, is_adult: false });
    expect(rows[0].privacy).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' }); // di bawah 18 (default): tanpa chat
  });

  describe('watches', () => {
    it('user cuma lihat tontonannya sendiri', async () => {
      const rows = await as(db, 'authenticated', A, async (q) => (await q('select user_id from public.watches')).rows);
      expect(rows).toEqual([{ user_id: A }]);
    });

    it('anon nggak bisa baca sama sekali', async () => {
      const code = await as(db, 'anon', null, (q) => errorCode(() => q('select * from public.watches')));
      expect(code).toBe(DENIED);
    });

    it('IDOR: A nggak bisa nambah tontonan atas nama B', async () => {
      const code = await as(db, 'authenticated', A, (q) =>
        errorCode(() =>
          q("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, $2, 5, 'zip')", [B, FILM_2]),
        ),
      );
      expect(code).toBe(DENIED);
    });

    it('IDOR: A nggak bisa ubah atau hapus tontonan B', async () => {
      const updated = await as(db, 'authenticated', A, async (q) =>
        (await q('update public.watches set rating = 0.5 where user_id = $1', [B])).rowCount,
      );
      const deleted = await as(db, 'authenticated', A, async (q) =>
        (await q('delete from public.watches where user_id = $1', [B])).rowCount,
      );
      expect(updated).toBe(0);
      expect(deleted).toBe(0);
      const { rows } = await db.query('select rating from public.watches where user_id = $1', [B]);
      expect(rows).toEqual([{ rating: '3.0' }]);
    });

    it('A nggak bisa mindahin tontonannya sendiri jadi milik B', async () => {
      const code = await as(db, 'authenticated', A, (q) =>
        errorCode(() => q('update public.watches set user_id = $1 where user_id = $2', [B, A])),
      );
      expect(code).toBe(DENIED);
    });

    it('A bisa upsert tontonannya sendiri', async () => {
      const rows = await as(db, 'authenticated', A, async (q) => {
        await q(
          `insert into public.watches (user_id, tmdb_id, rating, liked, watched_on, source)
           values ($1, $2, 5, true, '2025-01-08', 'zip')
           on conflict (user_id, tmdb_id) do update set rating = excluded.rating, liked = excluded.liked`,
          [A, FILM_2],
        );
        return (await q('select tmdb_id, rating from public.watches order by tmdb_id')).rows;
      });
      expect(rows).toEqual([
        { tmdb_id: FILM_2, rating: '5.0' },
        { tmdb_id: FILM, rating: '4.5' },
      ]);
    });

    it('rating di luar 0.5–5 atau bukan kelipatan 0.5 ditolak', async () => {
      for (const rating of [0, 5.5, 3.3]) {
        const code = await as(db, 'authenticated', A, (q) =>
          errorCode(() =>
            q("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, $2, $3, 'zip')", [
              A,
              FILM_2,
              rating,
            ]),
          ),
        );
        expect(code, `rating ${rating}`).toBe('23514'); // check_violation
      }
    });
  });

  describe('profiles', () => {
    it('user cuma lihat profilnya sendiri; anon nggak bisa baca', async () => {
      const rows = await as(db, 'authenticated', A, async (q) => (await q('select id from public.profiles')).rows);
      expect(rows).toEqual([{ id: A }]);
      const code = await as(db, 'anon', null, (q) => errorCode(() => q('select * from public.profiles')));
      expect(code).toBe(DENIED);
    });

    it('IDOR: A nggak bisa ubah profil B', async () => {
      const count = await as(db, 'authenticated', A, async (q) =>
        (await q("update public.profiles set region = 'US' where id = $1", [B])).rowCount,
      );
      expect(count).toBe(0);
    });

    it('A bisa ubah kolom aman di profilnya sendiri', async () => {
      const row = await as(db, 'authenticated', A, async (q) =>
        (
          await q(
            "update public.profiles set region = 'ID', locale = 'id-ID', time_zone = 'Asia/Jakarta' where id = $1 returning region, locale",
            [A],
          )
        ).rows[0],
      );
      expect(row).toEqual({ region: 'ID', locale: 'id-ID' });
    });

    // username cuma diisi server setelah kode MB-XXXX ketemu di RSS (claim_letterboxd_username).
    it.each(['username', 'verified', 'is_adult', 'source'])('kolom %s nggak bisa diubah client', async (column) => {
      const value = column === 'source' ? "'zip'" : column === 'username' ? "'pwned'" : 'true';
      const code = await as(db, 'authenticated', A, (q) =>
        errorCode(() => q(`update public.profiles set ${column} = ${value} where id = $1`, [A])),
      );
      expect(code).toBe(DENIED);
    });

    it('client nggak bisa bikin atau hapus profil langsung', async () => {
      const insert = await as(db, 'authenticated', A, (q) =>
        errorCode(() => q('insert into public.profiles (id) values ($1)', ['00000000-0000-4000-8000-0000000000cc'])),
      );
      const del = await as(db, 'authenticated', A, (q) =>
        errorCode(() => q('delete from public.profiles where id = $1', [A])),
      );
      expect(insert).toBe(DENIED);
      expect(del).toBe(DENIED);
    });
  });

  describe('films & film_matches (katalog, ditulis server)', () => {
    it('films bisa dibaca anon dan authenticated', async () => {
      const anon = await as(db, 'anon', null, async (q) => (await q('select count(*)::int as n from public.films')).rows);
      expect(anon).toEqual([{ n: 2 }]);
    });

    it('authenticated nggak bisa nulis films', async () => {
      const code = await as(db, 'authenticated', A, (q) =>
        errorCode(() => q("insert into public.films (tmdb_id, title) values (1, 'Fake')")),
      );
      expect(code).toBe(DENIED);
    });

    it('film_matches tertutup total buat client', async () => {
      for (const role of ['anon', 'authenticated'] as const) {
        const code = await as(db, role, role === 'anon' ? null : A, (q) =>
          errorCode(() => q('select * from public.film_matches')),
        );
        expect(code, role).toBe(DENIED);
      }
    });

    it('service_role (server) bisa nulis katalog', async () => {
      const status = await as(db, 'service_role', null, async (q) => {
        await q("insert into public.films (tmdb_id, title, year) values (8392, 'My Neighbor Totoro', 1988)");
        await q("insert into public.film_matches (title_key, year, tmdb_id, status, score) values ('my neighbor totoro', 1988, 8392, 'matched', 1)");
        return (await q("select status from public.film_matches where title_key = 'my neighbor totoro'")).rows;
      });
      expect(status).toEqual([{ status: 'matched' }]);
    });

    it('status matched wajib punya tmdb_id, tv wajib punya tv_id', async () => {
      for (const sql of [
        "insert into public.film_matches (title_key, year, status) values ('x', 2000, 'matched')",
        "insert into public.film_matches (title_key, year, status) values ('x', 2000, 'tv')",
        "insert into public.film_matches (title_key, year, status, tv_id) values ('x', 2000, 'needs_review', 5)",
      ]) {
        const code = await as(db, 'service_role', null, (q) => errorCode(() => q(sql)));
        expect(code, sql).toBe('23514');
      }
      const ok = await as(db, 'service_role', null, (q) =>
        errorCode(() => q("insert into public.film_matches (title_key, year, status, tv_id) values ('mouse', 2021, 'tv', 110356)")),
      );
      expect(ok).toBeNull();
    });
  });
});
