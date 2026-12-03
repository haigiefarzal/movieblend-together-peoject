import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/** A6: entitlement cuma lewat fungsi webhook (service role), idempotent, refund nyabut item, premium wajib entitlement. */
const url = process.env.DATABASE_URL;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const DENIED = '42501';

describe.skipIf(!url)('billing', () => {
  const db = new pg.Client({ connectionString: url });
  let premiumId = '';
  const grant = (event: string, order: string, user = A) =>
    as(db, 'service_role', null, async (q) => (await q("select public.billing_grant($1, 'order.paid', $2, 'prod_neon', $3) as r", [event, user, order])).rows[0].r, { commit: true });
  const revoke = (event: string, order: string) =>
    as(db, 'service_role', null, async (q) => (await q("select public.billing_revoke($1, 'order.refunded', $2) as r", [event, order])).rows[0].r, { commit: true });
  const inventoryCount = async (user: string) => (await db.query('select count(*)::int as n from public.inventory where user_id = $1 and item_id = $2', [user, premiumId])).rows[0].n;

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query('insert into auth.users (id) values ($1), ($2)', [A, B]);
    premiumId = (
      await db.query("insert into public.items (slug, name_key, kind, rarity, source, premium, rig2d) values ('neon-frame', 'item.neonFrame', 'decoration', 'epic', 'shop', true, '{\"socket\": \"aura\", \"value\": \"neon-frame\"}') returning id")
    ).rows[0].id;
    await db.query("insert into public.products (sku, polar_product_id, item_id, price_cents, currency, active) values ('neon-frame', 'prod_neon', $1, 299, 'USD', true)", [premiumId]);
  });

  afterAll(async () => {
    await db.end();
  });

  it('client nggak bisa insert/update entitlement atau manggil fungsi webhook', async () => {
    for (const sql of [
      `insert into public.entitlements (user_id, sku, provider, provider_order_id, provider_event_id) values ('${A}', 'neon-frame', 'polar', 'o', 'e')`,
      `update public.entitlements set status = 'active'`,
      `select public.billing_grant('e', 'order.paid', '${A}', 'prod_neon', 'o')`,
      `select public.billing_revoke('e', 'order.refunded', 'o')`,
      `select * from public.webhook_events`,
      `select polar_product_id from public.products`,
    ]) {
      expect(await as(db, 'authenticated', A, (q) => errorCode(() => q(sql))), sql).toBe(DENIED);
    }
  });

  it('produk aktif boleh dilihat (tanpa id Polar)', async () => {
    const rows = await as(db, 'anon', null, async (q) => (await q('select sku, price_cents, currency from public.products')).rows);
    expect(rows).toEqual([{ sku: 'neon-frame', price_cents: 299, currency: 'USD' }]);
  });

  it('item premium nggak bisa dipasang sebelum bayar', async () => {
    expect(await as(db, 'authenticated', A, (q) => errorCode(() => q("select public.equip_item('decoration', $1)", [premiumId])))).toBe(DENIED);
  });

  it('order lunas -> entitlement + item; webhook dobel nggak bikin dobel', async () => {
    expect(await grant('evt_1', 'ord_1')).toBe('granted');
    expect(await grant('evt_1', 'ord_1')).toBe('duplicate'); // kiriman ulang event yang sama
    expect(await grant('evt_2', 'ord_1')).toBe('already_granted'); // event beda, order sama
    expect((await db.query("select count(*)::int as n from public.entitlements where provider_order_id = 'ord_1'")).rows[0].n).toBe(1);
    expect(await inventoryCount(A)).toBe(1);
    const mine = await as(db, 'authenticated', A, async (q) => (await q('select sku, status from public.entitlements')).rows);
    expect(mine).toEqual([{ sku: 'neon-frame', status: 'active' }]);
    const others = await as(db, 'authenticated', B, async (q) => (await q('select * from public.entitlements')).rows.length);
    expect(others).toBe(0);
  });

  it('setelah bayar bisa dipasang', async () => {
    const l = await as(db, 'authenticated', A, async (q) => (await q("select public.equip_item('decoration', $1) as l", [premiumId])).rows[0].l);
    expect(l.decoration).toBe('neon-frame');
    await db.query(`update public.profiles set loadout = jsonb_set(loadout, '{decoration}', '"neon-frame"') where id = $1`, [A]);
  });

  it('refund -> entitlement refunded, item dicabut + dilepas dari loadout; refund dobel aman', async () => {
    expect(await revoke('evt_3', 'ord_1')).toBe('revoked');
    expect(await revoke('evt_3', 'ord_1')).toBe('duplicate');
    expect(await revoke('evt_4', 'ord_unknown')).toBe('unknown_order');
    expect((await db.query("select status from public.entitlements where provider_order_id = 'ord_1'")).rows[0].status).toBe('refunded');
    expect(await inventoryCount(A)).toBe(0);
    expect((await db.query('select loadout from public.profiles where id = $1', [A])).rows[0].loadout.decoration).toBeUndefined();
    expect(await as(db, 'authenticated', A, (q) => errorCode(() => q("select public.equip_item('decoration', $1)", [premiumId])))).toBe(DENIED);
  });

  it('event "paid" yang telat datang setelah refund nggak ngembaliin item', async () => {
    expect(await grant('evt_5', 'ord_1')).toBe('already_granted');
    expect(await inventoryCount(A)).toBe(0);
  });

  it('item premium yang masuk inventori tanpa entitlement tetap nggak bisa dipasang', async () => {
    await db.query('insert into public.inventory (user_id, item_id) values ($1, $2)', [B, premiumId]);
    expect(await as(db, 'authenticated', B, (q) => errorCode(() => q("select public.equip_item('decoration', $1)", [premiumId])))).toBe(DENIED);
  });

  it('produk nggak dikenal -> gagal & event NGGAK dicatat (biar Polar kirim ulang setelah dibenerin)', async () => {
    const code = await as(db, 'service_role', null, (q) => errorCode(() => q("select public.billing_grant('evt_9', 'order.paid', $1, 'prod_x', 'ord_9')", [A])));
    expect(code).toBe('P0002');
    expect((await db.query("select count(*)::int as n from public.webhook_events where event_id = 'evt_9'")).rows[0].n).toBe(0);
  });
});
