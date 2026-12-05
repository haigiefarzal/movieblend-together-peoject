import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Kostum film (docs/film-costumes.md): trial 14 hari per akun, koin cuma nambah lewat webhook, beli pakai koin lewat RPC server,
 * trial habis = kostum yang belum dibeli dilepas. Client nggak bisa nyentuh saldo atau kepemilikan.
 */
const url = process.env.DATABASE_URL;
const NEW = '00000000-0000-4000-8000-0000000000c1'; // akun baru (masih trial)
const OLD = '00000000-0000-4000-8000-0000000000c2'; // akun lama (trial habis)
const OTHER = '00000000-0000-4000-8000-0000000000c3';
const PART = '00000000-0000-4000-8000-0000000000c4'; // refund sebagian
const PART2 = '00000000-0000-4000-8000-0000000000c5';
const DENIED = '42501';

describe.skipIf(!url)('kostum film: koin + trial', () => {
  const db = new pg.Client({ connectionString: url });
  const id = async (slug: string) => (await db.query('select id from public.items where slug = $1', [slug])).rows[0].id as string;
  const loadout = async (user: string) => (await db.query('select loadout from public.profiles where id = $1', [user])).rows[0].loadout;
  const balance = async (user: string) => (await db.query('select balance from public.coin_wallets where user_id = $1', [user])).rows[0]?.balance ?? 0;
  const owns = async (user: string, slug: string) =>
    (await db.query('select count(*)::int as n from public.inventory i join public.items t on t.id = i.item_id where i.user_id = $1 and t.slug = $2', [user, slug])).rows[0].n === 1;
  const equip = (user: string, slot: string, itemId: string | null) =>
    as(db, 'authenticated', user, async (q) => (await q('select public.equip_item($1, $2) as l', [slot, itemId])).rows[0].l);
  const buy = (user: string, itemId: string) =>
    as(db, 'service_role', null, async (q) => (await q('select public.buy_item_with_coins($1, $2) as r', [user, itemId])).rows[0].r, { commit: true });
  /** Pesan exception Postgres (null kalau sukses): kode error app ada di pesan, kayak yang dibaca route API. */
  const failure = async (run: () => Promise<unknown>) => {
    try {
      await run();
      return null;
    } catch (error) {
      return (error as Error).message;
    }
  };
  const grant = (event: string, order: string, product: string, user = OLD) =>
    as(db, 'service_role', null, async (q) => (await q("select public.billing_grant($1, 'order.paid', $2, $3, $4) as r", [event, user, product, order])).rows[0].r, { commit: true });
  const revoke = (event: string, order: string) =>
    as(db, 'service_role', null, async (q) => (await q("select public.billing_revoke($1, 'order.refunded', $2) as r", [event, order])).rows[0].r, { commit: true });
  const partial = (event: string, order: string, refunded: number, net: number) =>
    as(db, 'service_role', null, async (q) => (await q("select public.billing_partial_refund($1, 'order.refunded', $2, $3, $4) as r", [event, order, refunded, net])).rows[0].r, { commit: true });
  const eventResult = async (event: string) => (await db.query('select result from public.webhook_events where event_id = $1', [event])).rows[0]?.result;

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query('insert into auth.users (id) values ($1), ($2), ($3), ($4), ($5)', [NEW, OLD, OTHER, PART, PART2]);
    // Daftar 20 hari lalu -> trial (14 hari) udah lewat.
    await db.query("update public.profiles set created_at = now() - interval '20 days' where id = $1", [OLD]);
    // Owner nyalain paket koin setelah produknya ada di Polar (runbook).
    await db.query("update public.products set polar_product_id = 'prod_coins_650', active = true where sku = 'coins-650'");
    await db.query("update public.products set polar_product_id = 'prod_coins_300', active = true where sku = 'coins-300'");
  });

  afterAll(async () => {
    await db.end();
  });

  it('katalog film: 15 item gelombang 1, semuanya punya film + harga koin, bukan premium entitlement', async () => {
    const rows = (await db.query("select slug, film, price_coins, premium, source, tmdb_id from public.items where collection = 'film'")).rows;
    expect(rows.length).toBeGreaterThanOrEqual(15);
    for (const r of rows) {
      expect(r.film, r.slug).toMatch(/^[a-z0-9-]+$/);
      expect(r.slug.endsWith(`-${r.film}`), r.slug).toBe(true); // slug = <karakter>-<film>
      expect(r.price_coins, r.slug).toBeGreaterThan(0);
      expect(r.premium, r.slug).toBe(false);
      expect(r.source, r.slug).toBe('shop');
      expect(r.tmdb_id, r.slug).toBeGreaterThan(0);
    }
    expect(rows.map((r) => r.film)).toEqual(expect.arrayContaining(['fight-club', 'little-miss-sunshine', 'justice-league']));
  });

  it('aturan katalog: item koin nggak boleh premium, koleksi film wajib harga, paket = item XOR koin', async () => {
    for (const sql of [
      "insert into public.items (slug, name_key, kind, rarity, source, premium, price_coins) values ('x-a', 'item.xA', 'outfit', 'rare', 'shop', true, 10)",
      "insert into public.items (slug, name_key, kind, rarity, source, price_coins) values ('x-b', 'item.xB', 'outfit', 'rare', 'starter', 10)",
      "insert into public.items (slug, name_key, kind, rarity, source, collection, film) values ('x-c', 'item.xC', 'outfit', 'rare', 'shop', 'film', 'x')",
      "insert into public.products (sku, coins, item_id) values ('x-d', 10, (select id from public.items where slug = 'bob'))",
      "insert into public.products (sku) values ('x-e')",
    ]) {
      expect(await errorCode(() => db.query(sql)), sql).toBe('23514');
    }
  });

  it('client nggak bisa nulis saldo/buku besar atau manggil fungsi server', async () => {
    const item = await id('batman-justice-league');
    for (const sql of [
      `insert into public.coin_wallets (user_id, balance) values ('${NEW}', 99999)`,
      `update public.coin_wallets set balance = 99999`,
      `insert into public.coin_ledger (user_id, delta, reason, ref, balance_after) values ('${NEW}', 5, 'adjust', 'x', 5)`,
      `select public.buy_item_with_coins('${NEW}', '${item}')`,
      `select public.coin_apply('${NEW}', 500, 'adjust', 'x')`,
      `select public.release_trial_items('${NEW}')`,
      `select public.release_expired_trials()`,
      `select public.costume_trial_ends('${NEW}')`,
      `insert into public.inventory (user_id, item_id) values ('${NEW}', '${item}')`,
    ]) {
      expect(await as(db, 'authenticated', NEW, (q) => errorCode(() => q(sql))), sql).toBe(DENIED);
    }
    expect(await as(db, 'anon', null, (q) => errorCode(() => q('select * from public.coin_wallets')))).toBe(DENIED);
  });

  it('paket koin aktif keliatan (jumlah koin + harga tampilan), yang nonaktif nggak', async () => {
    const rows = await as(db, 'anon', null, async (q) => (await q('select sku, coins, item_id from public.products where coins is not null order by coins')).rows);
    expect(rows).toEqual([
      { sku: 'coins-300', coins: 300, item_id: null },
      { sku: 'coins-650', coins: 650, item_id: null },
    ]);
  });

  it('masih trial: kostum film boleh dipasang tanpa dibeli', async () => {
    const l = await equip(NEW, 'outfit', await id('superman-justice-league'));
    expect(l.outfit).toBe('superman-justice-league');
    const acc = await equip(NEW, 'head', await id('wonder-tiara-justice-league'));
    expect(acc.equipped).toEqual({ head: 'wonder-tiara-justice-league' });
    const bus = await equip(NEW, 'backdrop', await id('hoover-bus-little-miss-sunshine'));
    expect(bus.backdrop).toBe('hoover-bus-little-miss-sunshine');
  });

  it('trial nggak berlaku buat item non-film (item selera tetap wajib dimiliki)', async () => {
    expect(await as(db, 'authenticated', NEW, async (q) => errorCode(async () => q('select public.equip_item($1, $2)', ['face', await id('critic-eye-glasses')])))).toBe(DENIED);
  });

  it('trial habis: kostum yang belum dibeli ditolak', async () => {
    expect(await as(db, 'authenticated', OLD, async (q) => errorCode(async () => q('select public.equip_item($1, $2)', ['outfit', await id('batman-justice-league')])))).toBe(DENIED);
  });

  it('beli: saldo kurang ditolak, item bukan jualan ditolak', async () => {
    expect(await failure(async () => buy(OLD, await id('batman-justice-league')))).toMatch(/insufficient_coins/);
    expect(await failure(async () => buy(OLD, await id('bob')))).toMatch(/not_for_sale/);
    expect(await owns(OLD, 'batman-justice-league')).toBe(false);
  });

  it('top-up lewat webhook: koin masuk sekali per order, event dobel / event lain buat order sama nggak nambah', async () => {
    expect(await grant('evt_c1', 'ord_c1', 'prod_coins_650')).toBe('granted');
    expect(await grant('evt_c1', 'ord_c1', 'prod_coins_650')).toBe('duplicate');
    expect(await grant('evt_c2', 'ord_c1', 'prod_coins_650')).toBe('already_granted');
    expect(await balance(OLD)).toBe(650);
    const ledger = await as(db, 'authenticated', OLD, async (q) => (await q('select delta, reason, ref, balance_after from public.coin_ledger')).rows);
    expect(ledger).toEqual([{ delta: 650, reason: 'topup', ref: 'polar:ord_c1', balance_after: 650 }]);
    // Orang lain nggak bisa lihat dompet/buku besar OLD.
    expect(await as(db, 'authenticated', OTHER, async (q) => (await q('select * from public.coin_wallets')).rows.length)).toBe(0);
    expect(await as(db, 'authenticated', OTHER, async (q) => (await q('select * from public.coin_ledger')).rows.length)).toBe(0);
    // Dompet sendiri kebaca lewat RLS.
    expect(await as(db, 'authenticated', OLD, async (q) => (await q('select balance from public.coin_wallets')).rows)).toEqual([{ balance: 650 }]);
  });

  it('beli pakai koin: saldo dipotong harga dari katalog, item masuk inventori, beli lagi ditolak', async () => {
    const batman = await id('batman-justice-league');
    const r = await buy(OLD, batman);
    expect(r).toMatchObject({ balance: 350, itemId: batman, slug: 'batman-justice-league' });
    expect(await balance(OLD)).toBe(350);
    expect(await owns(OLD, 'batman-justice-league')).toBe(true);
    expect(await failure(() => buy(OLD, batman))).toMatch(/already_owned/);
    expect(await balance(OLD)).toBe(350);
    // Udah dimiliki -> boleh dipasang walau trial habis.
    expect((await equip(OLD, 'outfit', batman)).outfit).toBe('batman-justice-league');
    await db.query(`update public.profiles set loadout = jsonb_set(loadout, '{outfit}', '"batman-justice-league"') where id = $1`, [OLD]);
  });

  it('isi paket dikunci setelah disambung ke Polar (ganti isi = SKU baru); yang belum disambung masih boleh diubah', async () => {
    expect(await failure(() => db.query("update public.products set coins = 100 where sku = 'coins-650'"))).toMatch(/pack_coins_locked/);
    await db.query("update public.products set coins = 1500 where sku = 'coins-1400'");
    await db.query("update public.products set coins = 1400 where sku = 'coins-1400'");
    // Harga tampilan & status aktif tetap boleh diubah.
    await db.query("update public.products set price_cents = 999 where sku = 'coins-650'");
  });

  it('refund paket koin: dipotong sebanyak yang dulu masuk; koin yang kepakai = item setelah top-up dicabut (paling baru dulu)', async () => {
    // Saldo 350 (sisa ord_c1 setelah Batman). Top-up 300 lalu beli 2 kostum epic (200 + 200) -> 250.
    expect(await grant('evt_c8', 'ord_c8', 'prod_coins_300')).toBe('granted');
    expect(await balance(OLD)).toBe(650);
    await buy(OLD, await id('superman-justice-league'));
    await buy(OLD, await id('the-flash-justice-league'));
    expect(await balance(OLD)).toBe(250);
    await db.query(`update public.profiles set loadout = jsonb_set(loadout, '{outfit}', '"the-flash-justice-league"') where id = $1`, [OLD]);

    // Refund ord_c8 (300) -> -50. Item paling baru (Flash) dicabut + dilepas, 200 balik -> 150. Superman + Batman tetap.
    expect(await revoke('evt_c9', 'ord_c8')).toBe('revoked');
    expect(await revoke('evt_c9', 'ord_c8')).toBe('duplicate');
    expect(await balance(OLD)).toBe(150);
    expect(await owns(OLD, 'the-flash-justice-league')).toBe(false);
    expect(await owns(OLD, 'superman-justice-league')).toBe(true);
    expect(await owns(OLD, 'batman-justice-league')).toBe(true);
    expect((await loadout(OLD)).outfit).toBe('default-outfit');
    const tail = await as(db, 'authenticated', OLD, async (q) =>
      (await q("select delta, reason, ref like 'revoke:%' as revoke, balance_after from public.coin_ledger order by id desc limit 2")).rows,
    );
    expect(tail).toEqual([
      { delta: 200, reason: 'adjust', revoke: true, balance_after: 150 },
      { delta: -300, reason: 'refund', revoke: false, balance_after: -50 },
    ]);
    const result = (await db.query("select result from public.webhook_events where event_id = 'evt_c9'")).rows[0].result;
    expect(result).toBe('revoked:1_items');

    // Item yang dicabut bisa dibeli lagi (pembelian ke-2 = ref baru), dipotong sekali.
    const flash = await failure(async () => buy(OLD, await id('the-flash-justice-league')));
    expect(flash).toMatch(/insufficient_coins/); // 150 < 200
    await db.query(`update public.profiles set loadout = jsonb_set(loadout, '{outfit}', '"batman-justice-league"') where id = $1`, [OLD]);
  });

  it('refund nggak bisa dipancing pakai ubah isi paket: yang dipotong = jumlah yang dulu masuk', async () => {
    // Paket yang belum disambung boleh diubah isinya, tapi refund tetap pakai baris top-up di buku besar.
    await db.query("insert into public.products (sku, polar_product_id, coins, price_cents, currency, active) values ('coins-test', null, 500, 100, 'USD', true)");
    await db.query("update public.products set polar_product_id = 'prod_coins_test' where sku = 'coins-test'");
    expect(await grant('evt_c10', 'ord_c10', 'prod_coins_test', OTHER)).toBe('granted');
    expect(await balance(OTHER)).toBe(500);
    // Lepas sambungan, ubah isi, sambung lagi (jalan memutar admin) -> refund tetap 500.
    await db.query("update public.products set polar_product_id = null where sku = 'coins-test'");
    await db.query("update public.products set coins = 50, polar_product_id = 'prod_coins_test' where sku = 'coins-test'");
    expect(await revoke('evt_c11', 'ord_c10')).toBe('revoked');
    expect(await balance(OTHER)).toBe(0);
    await db.query("update public.products set active = false, polar_product_id = null where sku = 'coins-test'");
  });

  it('refund datang sebelum "paid": koin nggak pernah masuk', async () => {
    expect(await revoke('evt_c4', 'ord_c2')).toBe('unknown_order');
    expect(await grant('evt_c5', 'ord_c2', 'prod_coins_300', OTHER)).toBe('refunded_before_paid');
    expect(await balance(OTHER)).toBe(0);
  });

  it('trial habis -> kostum yang belum dibeli dilepas (per orang + cron), yang udah dibeli tetap', async () => {
    // OLD masih "make" kostum trial dari dulu (sebelum trial habis) + Batman yang udah dibeli.
    await db.query(
      `update public.profiles set loadout = loadout
         || jsonb_build_object('backdrop', 'hoover-bus-little-miss-sunshine', 'hair', 'bob')
         || jsonb_build_object('equipped', jsonb_build_object('face', 'olive-glasses-little-miss-sunshine', 'handR', 'soap-bar-fight-club'))
       where id = $1`,
      [OLD],
    );
    const released = await as(db, 'service_role', null, async (q) => (await q('select public.release_trial_items($1) as n', [OLD])).rows[0].n, { commit: true });
    expect(released).toBe(3);
    expect(await loadout(OLD)).toMatchObject({ outfit: 'batman-justice-league', backdrop: 'cinema-seats', hair: 'bob', equipped: {} });

    // Akun yang masih trial nggak disentuh.
    const opts = { commit: true };
    await as(db, 'authenticated', NEW, async (q) => {
      await q('select public.equip_item($1, $2)', ['outfit', await id('superman-justice-league')]);
      await q('select public.equip_item($1, $2)', ['head', await id('wonder-tiara-justice-league')]);
      await q('select public.equip_item($1, $2)', ['backdrop', await id('hoover-bus-little-miss-sunshine')]);
    }, opts);
    expect(await as(db, 'service_role', null, async (q) => (await q('select public.release_trial_items($1) as n', [NEW])).rows[0].n)).toBe(0);
    expect((await loadout(NEW)).outfit).toBe('superman-justice-league');

    // Cron: NEW lewat masa trial -> ikut dilepas.
    await db.query("update public.profiles set created_at = now() - interval '15 days' where id = $1", [NEW]);
    const summary = await as(db, 'service_role', null, async (q) => (await q('select public.cleanup_expired() as s')).rows[0].s, { commit: true });
    expect(summary.trialItemsReleased).toBe(3);
    expect(await loadout(NEW)).toMatchObject({ outfit: 'default-outfit', backdrop: 'cinema-seats', equipped: {} });
    expect((await loadout(OLD)).outfit).toBe('batman-justice-league');
  });

  it('webhook item premium lama tetap jalan (bukan paket koin)', async () => {
    const neon = (await db.query("insert into public.items (slug, name_key, kind, rarity, source, premium, rig2d) values ('neon-frame', 'item.neonFrame', 'decoration', 'epic', 'shop', true, '{\"socket\": \"aura\", \"value\": \"neon-frame\"}') returning id")).rows[0].id;
    await db.query("insert into public.products (sku, polar_product_id, item_id, active) values ('neon-frame', 'prod_neon', $1, true)", [neon]);
    expect(await grant('evt_c6', 'ord_c6', 'prod_neon', OTHER)).toBe('granted');
    expect(await owns(OTHER, 'neon-frame')).toBe(true);
    expect(await balance(OTHER)).toBe(0);
    // Refund item: cuma item itu yang dilepas, aksesori lain nggak kehapus.
    await db.query(`update public.profiles set loadout = loadout || '{"decoration": "neon-frame", "equipped": {"face": "critic-eye-glasses"}}'::jsonb where id = $1`, [OTHER]);
    expect(await revoke('evt_c7', 'ord_c6')).toBe('revoked');
    expect(await owns(OTHER, 'neon-frame')).toBe(false);
    expect(await loadout(OTHER)).toMatchObject({ equipped: { face: 'critic-eye-glasses' } });
    expect((await loadout(OTHER)).decoration).toBeUndefined();
  });

  it('refund sebagian paket koin: ditarik sebanding (bulat ke atas), kumulatif, event dobel / telat nggak narik dua kali', async () => {
    expect(await grant('evt_p1', 'ord_p1', 'prod_coins_300', PART)).toBe('granted');
    expect(await balance(PART)).toBe(300);
    // $2,50 dari $4,99 balik -> ceil(300 × 250 / 499) = 151 koin.
    expect(await partial('evt_p2', 'ord_p1', 250, 499)).toBe('partial_refund');
    expect(await eventResult('evt_p2')).toBe('partial:-151');
    expect(await balance(PART)).toBe(149);
    expect(await partial('evt_p2', 'ord_p1', 250, 499)).toBe('duplicate');
    // Refund kedua: total jadi $3,00 -> target 181, yang ditarik cuma selisihnya (30).
    expect(await partial('evt_p3', 'ord_p1', 300, 499)).toBe('partial_refund');
    expect(await balance(PART)).toBe(119);
    // Event lama nyampe telat (total $2,50) -> nggak narik apa-apa.
    expect(await partial('evt_p4', 'ord_p1', 250, 499)).toBe('partial_refund');
    expect(await eventResult('evt_p4')).toBe('partial_noop');
    expect(await balance(PART)).toBe(119);
    // Akhirnya refund penuh: sisa 119 ditarik, total yang ditarik = 300 (persis yang dulu masuk).
    expect(await revoke('evt_p5', 'ord_p1')).toBe('revoked');
    expect(await balance(PART)).toBe(0);
    const refunds = (await db.query("select coalesce(sum(delta), 0)::int as n from public.coin_ledger where user_id = $1 and reason = 'refund'", [PART])).rows[0].n;
    expect(refunds).toBe(-300);
    // Refund sebagian setelah penuh -> nggak ngapa-ngapain.
    expect(await partial('evt_p6', 'ord_p1', 400, 499)).toBe('partial_refund');
    expect(await eventResult('evt_p6')).toBe('already_refunded');
    expect(await balance(PART)).toBe(0);
  });

  it('refund sebagian, koinnya udah kepakai: kostum terakhir yang dibeli pakai koin itu dicabut', async () => {
    expect(await grant('evt_p7', 'ord_p7', 'prod_coins_300', PART2)).toBe('granted');
    await buy(PART2, await id('superman-justice-league')); // 200
    expect(await balance(PART2)).toBe(100);
    // ceil(300 × 300 / 499) = 181 -> 100 - 181 = -81 -> Superman dicabut (+200) -> 119.
    expect(await partial('evt_p8', 'ord_p7', 300, 499)).toBe('partial_refund');
    expect(await eventResult('evt_p8')).toBe('partial:-181:revoked:1_items');
    expect(await balance(PART2)).toBe(119);
    expect(await owns(PART2, 'superman-justice-league')).toBe(false);
  });

  it('refund sebagian sebelum "paid" = error (event nggak kecatat, Polar kirim ulang nanti); item = tetap dipunya', async () => {
    expect(await failure(() => partial('evt_p9', 'ord_p9', 100, 499))).toMatch(/order_not_granted/);
    expect(await eventResult('evt_p9')).toBeUndefined();
    expect(await failure(() => partial('evt_p0', 'ord_p9', 0, 499))).toMatch(/invalid_amount/);

    expect(await grant('evt_p10', 'ord_p10', 'prod_neon', PART)).toBe('granted');
    expect(await partial('evt_p11', 'ord_p10', 100, 499)).toBe('partial_refund');
    expect(await eventResult('evt_p11')).toBe('partial_item_kept');
    expect(await owns(PART, 'neon-frame')).toBe(true);
  });

  it('paid + refunded barengan buat order yang sama: diproses satu-satu (refund duluan -> koin nggak pernah masuk)', async () => {
    const other = new pg.Client({ connectionString: url });
    await other.connect();
    try {
      // Refund (belum commit) megang kunci order. Grant dari koneksi lain harus nunggu, lalu lihat tombstone-nya.
      await db.query('begin');
      await db.query('set local role service_role');
      expect((await db.query("select public.billing_revoke('evt_l1', 'order.refunded', 'ord_l1') as r")).rows[0].r).toBe('unknown_order');
      let settled = false;
      const grantLater = (async () => {
        await other.query('begin');
        await other.query('set local role service_role');
        const r = (await other.query("select public.billing_grant('evt_l2', 'order.paid', $1, 'prod_coins_300', 'ord_l1') as r", [PART])).rows[0].r;
        await other.query('commit');
        settled = true;
        return r;
      })();
      await new Promise((r) => setTimeout(r, 300));
      expect(settled).toBe(false); // ketahan kunci
      await db.query('commit');
      expect(await grantLater).toBe('refunded_before_paid');
      expect(await balance(PART)).toBe(0);
    } finally {
      await other.end();
    }
  });

  it('cron: lepas trial gagal nggak ngebatalin hapus retensi lain (dicatat di ops_events)', async () => {
    await db.query('begin');
    try {
      await db.query("create or replace function public.release_expired_trials() returns integer language plpgsql as $$ begin raise exception 'boom_trials'; end; $$");
      const s = (await db.query('select public.cleanup_expired() as s')).rows[0].s;
      expect(s.trialItemsReleased).toBeNull();
      expect(typeof s.rateLimits).toBe('number');
      const ops = (await db.query("select level, code, message from public.ops_events where source = 'cleanup.release_expired_trials'")).rows;
      expect(ops).toEqual([{ level: 'error', code: 'P0001', message: 'boom_trials' }]);
    } finally {
      await db.query('rollback'); // fungsi asli balik lagi
    }
  });
});
