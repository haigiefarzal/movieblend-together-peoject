import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Admin item (migration 20261218000000_admins.sql): akun di `admins` boleh makai semua item aktif (selera, kostum film di
 * luar trial, premium tanpa entitlement, item baru), tanpa nulis inventori/entitlement/koin. Client nggak bisa nyentuh
 * tabel atau fungsinya. Dicabut = item yang nggak dimiliki langsung dilepas (trigger). `release_unowned_items` jalan buat
 * semua orang tiap Ruang Ganti dibuka, jadi item sah orang biasa nggak boleh ikut kelepas.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;
const ADMIN = '00000000-0000-4000-8000-0000000000a1';
const NORMAL = '00000000-0000-4000-8000-0000000000a2';
const REG_OLD = '00000000-0000-4000-8000-0000000000a3'; // orang biasa, trial habis, punya item sah
const REG_NEW = '00000000-0000-4000-8000-0000000000a4'; // orang biasa, masih trial
const DENIED = '42501';

describe.skipIf(!url)('admin item', () => {
  const db = new pg.Client({ connectionString: url });
  const id = async (slug: string) => (await db.query('select id from public.items where slug = $1', [slug])).rows[0].id as string;
  const loadout = async (user: string) => (await db.query('select loadout from public.profiles where id = $1', [user])).rows[0].loadout;
  const wear = (user: string, look: Record<string, unknown>) =>
    db.query('update public.profiles set loadout = loadout || $2::jsonb where id = $1', [user, JSON.stringify(look)]);
  /** Pasang item sebagai user (rollback; cuma ngecek boleh/nggak). */
  const equip = (user: string, slot: string, itemId: string) =>
    as(db, 'authenticated', user, async (q) => (await q('select public.equip_item($1, $2) as l', [slot, itemId])).rows[0].l);
  const equipDenied = (user: string, slot: string, itemId: string) =>
    as(db, 'authenticated', user, (q) => errorCode(() => q('select public.equip_item($1, $2)', [slot, itemId])));
  const server = (text: string, params: unknown[]) => as(db, 'service_role', null, async (q) => (await q(text, params)).rows[0], { commit: true });
  const release = async (user: string) => Number((await server('select public.release_unowned_items($1) as n', [user])).n);
  let premium = '';

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query('insert into auth.users (id) values ($1), ($2), ($3), ($4)', [ADMIN, NORMAL, REG_OLD, REG_NEW]);
    // Daftar 20 hari lalu: trial kostum film (14 hari) udah habis. REG_NEW baru daftar (masih trial).
    await db.query("update public.profiles set created_at = now() - interval '20 days' where id = any($1)", [[ADMIN, NORMAL, REG_OLD]]);
    premium = (
      await db.query(
        "insert into public.items (slug, name_key, kind, rarity, source, premium, rig2d) values ('neon-frame', 'item.neonFrame', 'decoration', 'epic', 'shop', true, '{\"socket\": \"aura\", \"value\": \"neon-frame\"}') returning id",
      )
    ).rows[0].id;
    await db.query("insert into public.products (sku, polar_product_id, item_id, price_cents, currency, active) values ('neon-frame', 'prod_neon', $1, 299, 'USD', true)", [premium]);
    // Item sah orang biasa: premium lewat webhook (entitlement aktif), item selera + set duo di inventori.
    await server("select public.billing_grant('evt_reg', 'order.paid', $1, 'prod_neon', 'ord_reg') as r", [REG_OLD]);
    await db.query('insert into public.inventory (user_id, item_id) values ($1, $2), ($3, $4)', [
      REG_OLD,
      await id('horror-gremlin-hoodie'),
      REG_NEW,
      await id('torn-ticket'),
    ]);
    await db.query('insert into public.admins (user_id, note) values ($1, $2)', [ADMIN, 'tes']);
  });

  afterAll(async () => {
    await db.end();
  });

  it('client nggak bisa baca/nulis tabel admins atau manggil fungsinya', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      expect(await as(db, role, NORMAL, (q) => errorCode(() => q('select * from public.admins')))).toBe(DENIED);
      expect(await as(db, role, NORMAL, (q) => errorCode(() => q('insert into public.admins (user_id) values ($1)', [NORMAL])))).toBe(DENIED);
      expect(await as(db, role, NORMAL, (q) => errorCode(() => q('delete from public.admins')))).toBe(DENIED);
      expect(await as(db, role, NORMAL, (q) => errorCode(() => q('select public.is_admin($1)', [NORMAL])))).toBe(DENIED);
      expect(await as(db, role, NORMAL, (q) => errorCode(() => q('select public.release_unowned_items($1)', [NORMAL])))).toBe(DENIED);
    }
    expect((await server('select public.is_admin($1) as a', [ADMIN])).a).toBe(true);
    expect((await server('select public.is_admin($1) as a', [NORMAL])).a).toBe(false);
  });

  it('admin makai item selera, kostum film (trial habis), dan premium tanpa entitlement; orang biasa ditolak', async () => {
    const cases: [string, string][] = [
      ['outfit', await id('horror-gremlin-hoodie')],
      ['outfit', await id('batman-justice-league')],
      ['head', await id('wonder-tiara-justice-league')],
      ['decoration', premium],
    ];
    for (const [slot, item] of cases) {
      await expect(equip(ADMIN, slot, item)).resolves.toBeTruthy();
      expect(await equipDenied(NORMAL, slot, item)).toBe(DENIED);
    }
  });

  it('orang biasa: premium dengan entitlement aktif + item di inventori tetap boleh dipasang (nggak ada regresi)', async () => {
    expect((await equip(REG_OLD, 'decoration', premium)).decoration).toBe('neon-frame');
    expect((await equip(REG_OLD, 'outfit', await id('horror-gremlin-hoodie'))).outfit).toBe('horror-gremlin-hoodie');
    expect((await equip(REG_NEW, 'outfit', await id('batman-justice-league'))).outfit).toBe('batman-justice-league'); // trial
  });

  it('item baru yang ditambah nanti langsung kebuka buat admin', async () => {
    const fresh = (
      await db.query("insert into public.items (slug, name_key, kind, rarity, source) values ('future-cape', 'item.futureCape', 'outfit', 'legendary', 'seasonal') returning id")
    ).rows[0].id;
    expect((await equip(ADMIN, 'outfit', fresh)).outfit).toBe('future-cape');
    expect(await equipDenied(NORMAL, 'outfit', fresh)).toBe(DENIED);
  });

  it('item yang ditarik dari katalog (nonaktif) tetap ditolak, admin juga', async () => {
    const retired = (
      await db.query("insert into public.items (slug, name_key, kind, rarity, source, active) values ('retired-hat', 'item.retiredHat', 'outfit', 'rare', 'seasonal', false) returning id")
    ).rows[0].id;
    expect(await as(db, 'authenticated', ADMIN, (q) => errorCode(() => q('select public.equip_item($1, $2)', ['outfit', retired])))).toBe('P0002');
  });

  it('pasang + coba beli beneran (commit): admin tetap nggak dapet baris inventori / entitlement / koin', async () => {
    const batman = await id('batman-justice-league');
    // Commit beneran, biar hitungan di bawah bermakna (as() default-nya rollback).
    await as(db, 'authenticated', ADMIN, (q) => q('select public.equip_item($1, $2)', ['decoration', premium]), { commit: true });
    await as(db, 'authenticated', ADMIN, (q) => q('select public.equip_item($1, $2)', ['outfit', batman]), { commit: true });
    expect(await loadout(ADMIN)).toMatchObject({ outfit: 'batman-justice-league', decoration: 'neon-frame' });
    // Beli ditolak sebelum nyentuh dompet (error = transaksi batal, jadi nggak ada yang bisa ke-commit).
    expect(await as(db, 'service_role', null, (q) => errorCode(() => q('select public.buy_item_with_coins($1, $2)', [ADMIN, batman])))).toBe('23505');
    const n = async (table: string) => (await db.query(`select count(*)::int as n from public.${table} where user_id = $1`, [ADMIN])).rows[0].n;
    expect(await n('inventory')).toBe(0);
    expect(await n('entitlements')).toBe(0);
    expect(await n('coin_wallets')).toBe(0);
    expect(await n('coin_ledger')).toBe(0);
  });

  it('trial habis: kostum film admin nggak dilepas (per orang + cron), punya orang biasa dilepas', async () => {
    const worn = { outfit: 'batman-justice-league', equipped: { head: 'wonder-tiara-justice-league' } };
    await wear(ADMIN, worn);
    await wear(NORMAL, worn);
    expect(Number((await server('select public.release_trial_items($1) as n', [ADMIN])).n)).toBe(0);
    expect(await release(ADMIN)).toBe(0);
    await server('select public.release_expired_trials() as n', []);
    expect(await loadout(ADMIN)).toMatchObject(worn);
    expect(await loadout(NORMAL)).toMatchObject({ outfit: 'default-outfit', equipped: {} });
  });

  it('Ruang Ganti orang biasa: item sah (starter, inventori, premium + entitlement, duo, film selama trial) nggak kelepas', async () => {
    const oldLook = { hair: 'default', outfit: 'horror-gremlin-hoodie', decoration: 'neon-frame', equipped: {} };
    await wear(REG_OLD, oldLook);
    expect(await release(REG_OLD)).toBe(0);
    expect(await loadout(REG_OLD)).toMatchObject(oldLook);

    // Masih trial: film boleh, set duo di inventori boleh, tapi item selera yang nggak dimiliki tetap dilepas
    // (dulu kebuang karena collection NULL bikin syaratnya NULL selama trial).
    await wear(REG_NEW, { outfit: 'batman-justice-league', decoration: 'torn-ticket', equipped: { face: 'critic-eye-glasses' } });
    expect(await release(REG_NEW)).toBe(1);
    expect(await loadout(REG_NEW)).toMatchObject({ outfit: 'batman-justice-league', decoration: 'torn-ticket', equipped: {} });
  });

  it('dicabut: item yang nggak dimiliki langsung dilepas (trigger), pasang lagi ditolak, starter aman', async () => {
    await wear(ADMIN, { hair: 'default', outfit: 'horror-gremlin-hoodie', decoration: 'neon-frame', equipped: { head: 'wonder-tiara-justice-league' } });
    expect(await release(ADMIN)).toBe(0); // masih admin
    await db.query('delete from public.admins where user_id = $1', [ADMIN]);
    const l = await loadout(ADMIN);
    expect(l).toMatchObject({ hair: 'default', outfit: 'default-outfit', equipped: {} });
    expect(l.decoration).toBeUndefined();
    expect(await release(ADMIN)).toBe(0); // udah bersih
    expect(await equipDenied(ADMIN, 'outfit', await id('horror-gremlin-hoodie'))).toBe(DENIED);
  });

  it('akun dihapus = baris admin ikut kehapus (trigger nggak error)', async () => {
    await db.query('insert into public.admins (user_id) values ($1)', [NORMAL]);
    await db.query('delete from auth.users where id = $1', [NORMAL]);
    expect((await db.query('select count(*)::int as n from public.admins')).rows[0].n).toBe(0);
  });
});
