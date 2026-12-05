import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Film Saya, "Juga nonton" (migration 20261217000000_film_social.sql): cuma Rak Film publik + 18+ + terverifikasi,
 * blokir dua arah disaring, penonton harus 18+ + terverifikasi + udah nonton filmnya, rating nggak pernah keluar,
 * limit dijepit, client nggak bisa manggil.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 *
 * Catatan: syarat `p.is_adult` dan `p.verified` buat orang yang DITAMPILKAN nggak bisa dites sendiri-sendiri, karena
 * database udah nolak kondisinya duluan (trigger maksa Rak Film anak privat; username wajib terverifikasi). Di fungsi
 * tetap ditulis sebagai lapisan kedua.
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
/** 55 orang publik yang cuma nonton film 105 (buat tes limit). Namanya `zz..` biar urut paling belakang. */
const BULK = Array.from({ length: 55 }, (_, i) => ({ id: uid(200 + i), name: `zz${String(i).padStart(2, '0')}` }));
const year = new Date().getUTCFullYear();

const FILMS = [101, 102, 103, 104, 105];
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
  const names = (rows: { username: string }[]) => rows.map((r) => r.username);

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    const everyone = [VIEWER, PUBLIC_B, PRIVATE_C, MUTUALS_D, MINOR, BLOCKED_BY_VIEWER, BLOCKS_VIEWER, UNVERIFIED, PUBLIC_H, NO_AGE, ...BULK.map((b) => b.id)];
    for (const id of everyone) await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id.slice(-4)}@example.test`]);
    const named: [string, string][] = [
      [VIEWER, 'vina'],
      [PUBLIC_B, 'bima'],
      [PRIVATE_C, 'cici'],
      [MUTUALS_D, 'dodi'],
      [MINOR, 'mira'],
      [BLOCKED_BY_VIEWER, 'fajar'],
      [BLOCKS_VIEWER, 'gita'],
      [PUBLIC_H, 'hana'],
      [NO_AGE, 'nora'],
      ...BULK.map((b): [string, string] => [b.id, b.name]),
    ];
    // UNVERIFIED sengaja tanpa username: constraint nolak username tanpa verifikasi.
    for (const [id, name] of named) await db.query('update public.profiles set username = $2, verified = true where id = $1', [id, name]);
    for (const id of everyone.filter((id) => id !== MINOR && id !== NO_AGE)) await setup('select public.set_birth_year($1, $2)', [id, year - 30]);
    await setup('select public.set_birth_year($1, $2)', [MINOR, year - 15]);
    // Semua milih Rak Film publik (penonton juga), kecuali C (privat) dan D (mutual). Trigger maksa anak tetap privat.
    for (const id of everyone.filter((id) => id !== PRIVATE_C && id !== MUTUALS_D)) await db.query('update public.profiles set privacy = $2 where id = $1', [id, shelf('public')]);
    await db.query('update public.profiles set privacy = $2 where id = $1', [PRIVATE_C, shelf('private')]);
    await db.query('update public.profiles set privacy = $2 where id = $1', [MUTUALS_D, shelf('mutuals')]);

    for (const id of FILMS) await db.query('insert into public.films (tmdb_id, title, year, poster_path) values ($1, $2, 2001, $3)', [id, `Film ${id}`, `/p${id}.jpg`]);
    // Penonton: 5 film, rating beda-beda (buat urutan contoh film). B nonton 3 yang sama, H nonton 1, BULK cuma 105.
    const ratings: Record<number, number | null> = { 101: 3, 102: 5, 103: null, 104: 4, 105: 2 };
    for (const id of FILMS) await db.query("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, $2, $3, 'zip')", [VIEWER, id, ratings[id]]);
    for (const id of [101, 102, 104]) await db.query("insert into public.watches (user_id, tmdb_id, rating, liked, source) values ($1, $2, 5, true, 'zip')", [PUBLIC_B, id]);
    await db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 101, 'rss')", [PUBLIC_H]);
    for (const id of [PRIVATE_C, MUTUALS_D, MINOR, BLOCKED_BY_VIEWER, BLOCKS_VIEWER, UNVERIFIED, NO_AGE])
      await db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 101, 'zip')", [id]);
    for (const b of BULK) await db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 105, 'zip')", [b.id]);
    await db.query('insert into public.blocks (blocker_id, blocked_id) values ($1, $2), ($3, $1)', [VIEWER, BLOCKED_BY_VIEWER, BLOCKS_VIEWER]);
  });

  afterAll(async () => {
    await db.end();
  });

  it('persiapan beneran nempel (biar tes lain nggak lolos kosong)', async () => {
    const rows = await sql("select username, is_adult, privacy ->> 'shelf' as shelf from public.profiles where id = any($1) order by username", [
      [VIEWER, PUBLIC_B, PRIVATE_C],
    ]);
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
    expect(names(rows)).toEqual(['bima', 'hana']);
    expect(rows.every((r) => Number(r.total) === 2)).toBe(true);
  });

  it('nggak pernah bawa rating, like, atau tanggal nonton', async () => {
    const [row] = await also(VIEWER, 102);
    expect(Object.keys(row ?? {}).sort()).toEqual(['loadout', 'signature_color', 'total', 'user_id', 'username']);
    const [n] = await neighbors(VIEWER);
    expect(Object.keys(n ?? {}).sort()).toEqual(['films', 'loadout', 'shared', 'signature_color', 'user_id', 'username']);
  });

  it('yang diblokir juga nggak lihat penonton (dua arah)', async () => {
    expect(names(await also(PUBLIC_H, 101))).toContain('vina');
    expect(names(await also(BLOCKED_BY_VIEWER, 101))).not.toContain('vina');
    expect(names(await also(BLOCKS_VIEWER, 101))).not.toContain('vina');
    expect(names(await neighbors(BLOCKED_BY_VIEWER))).not.toContain('vina');
    expect(names(await neighbors(PUBLIC_H))).toContain('vina');
  });

  it('penonton privat tetap bisa lihat orang lain, tapi dia sendiri nggak muncul', async () => {
    expect(names(await also(PRIVATE_C, 101))).toEqual(['bima', 'fajar', 'gita', 'hana', 'vina']);
    expect(names(await also(PUBLIC_B, 101))).not.toContain('cici');
    expect(names(await also(PUBLIC_B, 101))).not.toContain('dodi');
  });

  it('penonton di bawah 18 / umur belum dikonfirmasi / belum terverifikasi dapat kosong', async () => {
    for (const viewer of [MINOR, NO_AGE, UNVERIFIED]) {
      expect(await also(viewer, 101)).toEqual([]);
      expect(await neighbors(viewer)).toEqual([]);
    }
  });

  it('cuma buat film yang penonton sendiri udah tonton (nggak bisa nyapu katalog)', async () => {
    // H belum nonton 102, padahal B (publik) nonton.
    expect(await also(PUBLIC_H, 102)).toEqual([]);
    expect(names(await also(VIEWER, 102))).toEqual(['bima']);
  });

  it('tetangga selera: urut film sama terbanyak, contoh film urut rating penonton', async () => {
    const rows = await neighbors(VIEWER);
    expect(rows.slice(0, 3).map((r) => [r.username, Number(r.shared)])).toEqual([
      ['bima', 3],
      ['hana', 1],
      ['zz00', 1],
    ]);
    expect(rows[0]?.films).toEqual([102, 104, 101]);
    expect(rows).toHaveLength(6);
  });

  it('limit dijepit (nggak bisa minta ribuan baris), total tetap jumlah asli', async () => {
    const all = await server('select * from public.film_also_watched($1, 105, 100000)', [VIEWER]);
    expect(all).toHaveLength(50);
    expect(Number(all[0]?.total)).toBe(55);
    expect(await also(VIEWER, 105)).toHaveLength(12);
    expect(await server('select * from public.film_taste_neighbors($1, 1000)', [VIEWER])).toHaveLength(24);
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
