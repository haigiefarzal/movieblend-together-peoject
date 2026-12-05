import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/** A5: katalog, inventori, equip_item. Client nggak bisa ngasih item ke diri sendiri atau masang item yang nggak dia punya. */
const url = process.env.DATABASE_URL;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const DENIED = '42501';

describe.skipIf(!url)('items, inventory, equip_item', () => {
  const db = new pg.Client({ connectionString: url });
  const id = async (slug: string) => (await db.query('select id from public.items where slug = $1', [slug])).rows[0].id as string;
  const loadout = async (user: string) => (await db.query('select loadout from public.profiles where id = $1', [user])).rows[0].loadout;

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query('insert into auth.users (id) values ($1), ($2)', [A, B]);
    // A udah unlock kacamata kritikus (diisi server / service role).
    await db.query("insert into public.inventory (user_id, item_id) select $1, id from public.items where slug = 'critic-eye-glasses'", [A]);
  });

  afterAll(async () => {
    await db.end();
  });

  it('katalog awal ada (30 item v1 + koleksi film) dan bisa dibaca tanpa login', async () => {
    const n = await as(db, 'anon', null, async (q) => (await q('select count(*)::int as n from public.items where collection is null')).rows[0].n);
    expect(n).toBe(30);
    const film = await as(db, 'anon', null, async (q) => (await q("select count(*)::int as n from public.items where collection = 'film'")).rows[0].n);
    expect(film).toBeGreaterThanOrEqual(15);
  });

  it('profil baru punya loadout default', async () => {
    expect(await loadout(B)).toMatchObject({ hair: 'default', outfit: 'default-outfit', pose: 'idle', backdrop: 'cinema-seats', equipped: {} });
  });

  it('item starter boleh dipasang siapa aja', async () => {
    const r = await as(db, 'authenticated', B, async (q) => (await q('select public.equip_item($1, $2) as l', ['hair', await id('curly')])).rows[0].l);
    expect(r.hair).toBe('curly');
  });

  it('item selera cuma kalau udah dimiliki', async () => {
    const glasses = await id('critic-eye-glasses');
    const mine = await as(db, 'authenticated', A, async (q) => (await q('select public.equip_item($1, $2) as l', ['face', glasses])).rows[0].l);
    expect(mine.equipped).toEqual({ face: 'critic-eye-glasses' });
    expect(await as(db, 'authenticated', B, (q) => errorCode(() => q('select public.equip_item($1, $2)', ['face', glasses])))).toBe(DENIED);
  });

  it('slot harus cocok sama jenis/soket item', async () => {
    const code = await as(db, 'authenticated', A, async (q) => errorCode(async () => q('select public.equip_item($1, $2)', ['handL', await id('critic-eye-glasses')])));
    expect(code).toBe('22023');
    expect(await as(db, 'authenticated', A, (q) => errorCode(() => q("select public.equip_item('crown', null)")))).toBe('22023');
  });

  it('lepas item: aksesori hilang, rambut balik ke default', async () => {
    const r = await as(db, 'authenticated', A, async (q) => {
      await q('select public.equip_item($1, $2)', ['face', await id('critic-eye-glasses')]);
      await q('select public.equip_item($1, $2)', ['hair', await id('bun')]);
      await q("select public.equip_item('face', null)");
      return (await q("select public.equip_item('hair', null) as l")).rows[0].l;
    });
    expect(r).toMatchObject({ hair: 'default', equipped: {} });
  });

  it('client nggak bisa nulis inventori atau loadout langsung', async () => {
    for (const sql of [
      `insert into public.inventory (user_id, item_id) select '${B}', id from public.items where slug = 'critic-eye-glasses'`,
      `update public.profiles set loadout = '{"equipped": {"face": "critic-eye-glasses"}}' where id = '${B}'`,
      `insert into public.items (slug, name_key, kind, rarity, source) values ('hax', 'item.hax', 'hair', 'common', 'starter')`,
    ]) {
      expect(await as(db, 'authenticated', B, (q) => errorCode(() => q(sql))), sql).toBe(DENIED);
    }
  });

  it('inventori cuma kelihatan punya sendiri; anon nggak bisa equip', async () => {
    const seen = await as(db, 'authenticated', B, async (q) => (await q('select * from public.inventory')).rows.length);
    expect(seen).toBe(0);
    expect(await as(db, 'anon', null, (q) => errorCode(() => q("select public.equip_item('hair', null)")))).toBe(DENIED);
  });

  it('warna kulit cuma hex', async () => {
    const r = await as(db, 'authenticated', B, async (q) => (await q("select public.set_skin_tone('#a1b2c3') as l")).rows[0].l);
    expect(r.skinTone).toBe('#A1B2C3');
    expect(await as(db, 'authenticated', B, (q) => errorCode(() => q("select public.set_skin_tone('red; drop')")))).toBe('22023');
  });

  it('item premium wajib dari toko; aturan unlock aneh ditolak', async () => {
    const bad = await as(db, 'service_role', null, (q) =>
      errorCode(() => q("insert into public.items (slug, name_key, kind, rarity, source, premium) values ('x', 'item.x', 'hair', 'common', 'starter', true)")),
    );
    expect(bad).toBe('23514');
    const rule = await as(db, 'service_role', null, (q) =>
      errorCode(() => q("insert into public.items (slug, name_key, kind, rarity, source, unlock_rule, unlock_target) values ('y', 'item.y', 'hair', 'rare', 'taste', 'genre:1:watched; drop', 5)")),
    );
    expect(rule).toBe('23514');
  });
});
