import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Film Saya, "Juga nonton" (migration 20261217000000_film_social.sql): cuma Rak Film publik + 18+ + terverifikasi,
 * blokir dua arah disaring, penonton di bawah 18 dapat kosong, rating nggak pernah keluar, client nggak bisa manggil.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;
const DENIED = '42501';

const uid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const VIEWER = uid(1);
const PUBLIC_B = uid(2);
const PRIVATE_C = uid(3);
const MUTUALS_D = uid(4);
const MINOR = uid(5);
const BLOCKED_BY_VIEWER = uid(6);
const BLOCKS_VIEWER = uid(7);
const UNVERIFIED = uid(8);
const PUBLIC_H = uid(9);
const NO_AGE = uid(10);
const year = new Date().getUTCFullYear();

const FILMS = [101, 102, 103, 104];
const shelf = (value: string) => JSON.stringify({ showInLobby: false, shelf: value, chat: 'mutuals' });

describe.skipIf(!url)('film saya: juga nonton', () => {
  const db = new pg.Client({ connectionString: url });
  const sql = async (text: string, params?: unknown[]) => (await db.query(text, params)).rows;
  /** Panggil sebagai server (service role). */
  const server = async (text: string, params: unknown[] = []) => as(db, 'service_role', null, async (q) => (await q(text, params)).rows);
  /** Langkah persiapan yang harus nempel (as() default-nya rollback). */
  const setup = async (text: string, params: unknown[] = []) =>
    as(db, 'service_role', null, async (q) => (await q(text, params)).rows, { commit: true });
  const also = (viewer: string, film: number) => server('select * from public.film_also_watched($1, $2)', [viewer, film]);
  const neighbors = (viewer: string) => server('select * from public.film_taste_neighbors($1)', [viewer]);

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    const everyone = [VIEWER, PUBLIC_B, PRIVATE_C, MUTUALS_D, MINOR, BLOCKED_BY_VIEWER, BLOCKS_VIEWER, UNVERIFIED, PUBLIC_H, NO_AGE];
    for (const id of everyone) await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id.slice(-4)}@example.test`]);
    const names: [string, string][] = [
      [VIEWER, 'vina'],
      [PUBLIC_B, 'bima'],
      [PRIVATE_C, 'cici'],
      [MUTUALS_D, 'dodi'],
      [MINOR, 'mira'],
      [BLOCKED_BY_VIEWER, 'fajar'],
      [BLOCKS_VIEWER, 'gita'],
      [PUBLIC_H, 'hana'],
      [NO_AGE, 'nora'],
    ];
    for (const [id, name] of names) await db.query('update public.profiles set username = $2, verified = true where id = $1', [id, name]);
    for (const id of everyone.filter((id) => id !== MINOR && id !== NO_AGE))
      await setup('select public.set_birth_year($1, $2)', [id, year - 30]);
    await setup('select public.set_birth_year($1, $2)', [MINOR, year - 15]);
    // Semua milih Rak Film publik (penonton juga), kecuali C (privat) dan D (mutual). Trigger maksa anak tetap privat.
    for (const id of everyone.filter((id) => id !== PRIVATE_C && id !== MUTUALS_D))
      await db.query('update public.profiles set privacy = $2 where id = $1', [id, shelf('public')]);
    await db.query('update public.profiles set privacy = $2 where id = $1', [PRIVATE_C, shelf('private')]);
    await db.query('update public.profiles set privacy = $2 where id = $1', [MUTUALS_D, shelf('mutuals')]);

    for (const id of FILMS) await db.query('insert into public.films (tmdb_id, title, year, poster_path) values ($1, $2, 2001, $3)', [id, `Film ${id}`, `/p${id}.jpg`]);
    // Penonton: 4 film, rating beda-beda (buat urutan contoh film). B nonton 3 yang sama, H nonton 1.
    const ratings: Record<number, number | null> = { 101: 3, 102: 5, 103: null, 104: 4 };
    for (const id of FILMS) await db.query("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, $2, $3, 'zip')", [VIEWER, id, ratings[id]]);
    for (const id of [101, 102, 104]) await db.query("insert into public.watches (user_id, tmdb_id, rating, liked, source) values ($1, $2, 5, true, 'zip')", [PUBLIC_B, id]);
    await db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 101, 'rss')", [PUBLIC_H]);
    for (const id of [PRIVATE_C, MUTUALS_D, MINOR, BLOCKED_BY_VIEWER, BLOCKS_VIEWER, UNVERIFIED, NO_AGE])
      await db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 101, 'zip')", [id]);
    await db.query('insert into public.blocks (blocker_id, blocked_id) values ($1, $2), ($3, $1)', [VIEWER, BLOCKED_BY_VIEWER, BLOCKS_VIEWER]);
  });

  afterAll(async () => {
    await db.end();
  });

  it('persiapan beneran nempel (biar tes lain nggak lolos kosong)', async () => {
    const rows = await sql("select username, is_adult, privacy ->> 'shelf' as shelf from public.profiles where id = any() order by username", [[VIEWER, PUBLIC_B, PRIVATE_C]]);
    expect(rows).toEqual([
      { username: 'bima', is_adult: true, shelf: 'public' },
      { username: 'cici', is_adult: true, shelf: 'private' },
      { username: 'vina', is_adult: true, shelf: 'public' },
    ]);
  });

  it('anak tetap privat walau nyoba publik (trigger)', async () => {
    const [m] = await sql("select privacy ->> 'shelf' as shelf, is_adult from public.profiles where id = $1", [MINOR]);
    expect(m).toEqual({ shelf: 'private', is_adult: false });
  });

  it('cuma Rak Film publik + 18+ + terverifikasi; blokir dua arah & diri sendiri disaring', async () => {
    const rows = await also(VIEWER, 101);
    expect(rows.map((r) => r.username)).toEqual(['bima', 'hana']);
    expect(rows.every((r) => Number(r.total) === 2)).toBe(true);
  });

  it('nggak pernah bawa rating, like, atau tanggal nonton', async () => {
    const [row] = await also(VIEWER, 102);
    expect(Object.keys(row ?? {}).sort()).toEqual(['loadout', 'signature_color', 'total', 'user_id', 'username']);
    const [n] = await neighbors(VIEWER);
    expect(Object.keys(n ?? {}).sort()).toEqual(['films', 'loadout', 'shared', 'signature_color', 'user_id', 'username']);
  });

  it('yang diblokir juga nggak lihat penonton (dua arah)', async () => {
    expect((await also(PUBLIC_H, 101)).map((r) => r.username)).toContain('vina');
    expect((await also(BLOCKED_BY_VIEWER, 101)).map((r) => r.username)).not.toContain('vina');
    expect((await also(BLOCKS_VIEWER, 101)).map((r) => r.username)).not.toContain('vina');
  });

  it('penonton privat tetap bisa lihat orang lain, tapi dia sendiri nggak muncul', async () => {
    expect((await also(PRIVATE_C, 101)).map((r) => r.username)).toEqual(['bima', 'hana', 'vina']);
    expect((await also(PUBLIC_B, 101)).map((r) => r.username)).not.toContain('cici');
  });

  it('penonton di bawah 18 / umur belum dikonfirmasi dapat kosong', async () => {
    expect(await also(MINOR, 101)).toEqual([]);
    expect(await also(NO_AGE, 101)).toEqual([]);
    expect(await neighbors(MINOR)).toEqual([]);
    expect(await neighbors(NO_AGE)).toEqual([]);
  });

  it('tetangga selera: urut film sama terbanyak, contoh film urut rating penonton', async () => {
    const rows = await neighbors(VIEWER);
    expect(rows.map((r) => [r.username, Number(r.shared)])).toEqual([
      ['bima', 3],
      ['hana', 1],
    ]);
    expect(rows[0]?.films).toEqual([102, 104, 101]);
  });

  it('limit dijepit (nggak bisa minta ribuan baris)', async () => {
    const rows = await server('select * from public.film_also_watched($1, 101, 100000)', [VIEWER]);
    expect(rows.length).toBeLessThanOrEqual(50);
  });

  it('client (anon / authenticated) nggak bisa manggil fungsinya', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      expect(await errorCode(() => as(db, role, VIEWER, (q) => q('select * from public.film_also_watched($1, 101)', [VIEWER])))).toBe(DENIED);
      expect(await errorCode(() => as(db, role, VIEWER, (q) => q('select * from public.film_taste_neighbors($1)', [VIEWER])))).toBe(DENIED);
    }
  });

  it('tontonan orang lain tetap nggak kebaca client langsung (RLS)', async () => {
    const rows = await as(db, 'authenticated', VIEWER, async (q) => (await q('select user_id from public.watches where tmdb_id = 101')).rows);
    expect(rows.map((r) => r.user_id)).toEqual([VIEWER]);
  });
});
