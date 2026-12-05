import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * Hari 13: perbaikan hasil security review (migration 20261213000001_hardening.sql).
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;

const A = '00000000-0000-4000-8000-0000000000a3';
const B = '00000000-0000-4000-8000-0000000000b3';
const C = '00000000-0000-4000-8000-0000000000c3';
const DENIED = '42501';
const CHECK = '23514';
const INVALID = '22023';

const CHOICE = { public: true, hideRatings: true, hideUsernames: false };

describe.skipIf(!url)('hardening (security review hari 13)', () => {
  const db = new pg.Client({ connectionString: url });
  const sql = async (text: string, params?: unknown[]) => (await db.query(text, params)).rows;
  const service = <T>(fn: Parameters<typeof as<T>>[3]) => as<T>(db, 'service_role', null, fn, { commit: true });
  /** Klien terpisah buat uji paralel (satu pg.Client cuma bisa jalanin satu query sekaligus). */
  const parallel = async <T>(n: number, run: (c: pg.Client, i: number) => Promise<T>): Promise<T[]> => {
    const clients = await Promise.all(
      Array.from({ length: n }, async () => {
        const c = new pg.Client({ connectionString: url });
        await c.connect();
        return c;
      }),
    );
    try {
      return await Promise.all(clients.map((c, i) => as(c, 'service_role', null, () => run(c, i), { commit: true })));
    } finally {
      await Promise.all(clients.map((c) => c.end()));
    }
  };

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query(
      "insert into auth.users (id, email) values ($1, 'a3@example.com'), ($2, 'b3@example.com'), ($3, 'c3@example.com')",
      [A, B, C],
    );
  });

  afterAll(async () => {
    await db.end();
  });

  describe('fungsi baru cuma buat server', () => {
    it.each([
      ['rate_limit_peek', "select * from public.rate_limit_peek('x', 5, 60)"],
      ['bump_claim_attempts', `select public.bump_claim_attempts('${A}', 10)`],
      ['set_pfp', `select public.set_pfp('${A}', null)`],
      ['set_share_choice', `select public.set_share_choice('${A}', 'a', '{"public": true, "hideRatings": true, "hideUsernames": false}')`],
    ])('%s ditolak buat anon & authenticated', async (_, query) => {
      expect(await as(db, 'anon', null, (q) => errorCode(() => q(query)))).toBe(DENIED);
      expect(await as(db, 'authenticated', A, (q) => errorCode(() => q(query)))).toBe(DENIED);
    });

    it('tabel tombstone refund nggak kebaca client', async () => {
      expect(await as(db, 'authenticated', A, (q) => errorCode(() => q('select * from public.billing_refunded_orders')))).toBe(DENIED);
      expect(await as(db, 'anon', null, (q) => errorCode(() => q('select * from public.billing_refunded_orders')))).toBe(DENIED);
    });
  });

  describe('rate_limit_peek', () => {
    const peek = (key: string, limit: number) =>
      service(async (q) => (await q('select allowed, remaining from public.rate_limit_peek($1, $2, 600)', [key, limit])).rows[0]);
    const hit = (key: string, limit: number) =>
      service(async (q) => (await q('select allowed, remaining from public.rate_limit_hit($1, $2, 600)', [key, limit])).rows[0]);

    it('cuma baca (nggak nambah hitungan): jawab "kalau di-hit sekarang, hasilnya apa?"', async () => {
      const count = async () => (await sql("select coalesce(sum(count), 0)::int as n from public.rate_limits where key = 'loginEmail:p1'"))[0].n;
      expect(await peek('loginEmail:p1', 3)).toEqual({ allowed: true, remaining: 2 });
      expect(await peek('loginEmail:p1', 3)).toEqual({ allowed: true, remaining: 2 });
      expect(await count()).toBe(0);

      // Tiap peek = persis hasil hit yang nyusul.
      for (let i = 0; i < 4; i += 1) expect(await peek('loginEmail:p1', 3)).toEqual(await hit('loginEmail:p1', 3));
      expect(await count()).toBe(4);
    });

    it('limit 3: setelah 2 hit masih boleh (sisa 0), setelah 3 hit ditolak', async () => {
      await hit('loginEmail:p2', 3);
      await hit('loginEmail:p2', 3);
      expect(await peek('loginEmail:p2', 3)).toEqual({ allowed: true, remaining: 0 });
      await hit('loginEmail:p2', 3);
      expect(await peek('loginEmail:p2', 3)).toEqual({ allowed: false, remaining: 0 });
      expect((await sql("select count from public.rate_limits where key = 'loginEmail:p2'"))[0].count).toBe(3);
    });

    it('batas nggak valid ditolak', async () => {
      expect(await service((q) => errorCode(() => q("select * from public.rate_limit_peek('x', 0, 60)")))).toBe(INVALID);
    });
  });

  describe('bump_claim_attempts', () => {
    it('atomik: 20 percobaan paralel dengan batas 10 = tepat 10 yang dapet angka', async () => {
      await db.query(
        "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'alice', 'MB-7K2P', now() + interval '2 hours')",
        [A],
      );
      const results = await parallel(20, async (c) => (await c.query('select public.bump_claim_attempts($1, 10) as n', [A])).rows[0].n as number | null);
      expect(results.filter((n) => n !== null).sort((x, y) => (x ?? 0) - (y ?? 0))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect((await sql('select attempts from public.letterboxd_claims where user_id = $1', [A]))[0].attempts).toBe(10);
    });

    it('klaim kedaluwarsa / nggak ada -> NULL, nggak nambah', async () => {
      await db.query(
        "insert into public.letterboxd_claims (user_id, username, code, expires_at) values ($1, 'bob', 'MB-9QRS', now() - interval '1 minute')",
        [B],
      );
      expect(await service(async (q) => (await q('select public.bump_claim_attempts($1, 10) as n', [B])).rows[0].n)).toBeNull();
      expect((await sql('select attempts from public.letterboxd_claims where user_id = $1', [B]))[0].attempts).toBe(0);
      expect(await service(async (q) => (await q('select public.bump_claim_attempts($1, 10) as n', [C])).rows[0].n)).toBeNull();
    });
  });

  describe('set_pfp', () => {
    const setPfp = (user: string, pfp: unknown) =>
      service(async (q) => (await q('select public.set_pfp($1, $2::jsonb) as prev', [user, pfp === null ? null : JSON.stringify(pfp)])).rows[0].prev);

    it('balikin pfp sebelumnya, slot lain di loadout tetap', async () => {
      await db.query(`update public.profiles set loadout = jsonb_set(loadout, '{hair}', '"bob"') where id = $1`, [C]);
      const first = { kind: 'upload', url: 'https://x.supabase.co/storage/v1/object/public/pfp/c/1.webp' };
      const second = { kind: 'headshot', url: 'https://x.supabase.co/storage/v1/object/public/pfp/c/2.webp' };
      expect(await setPfp(C, first)).toBeNull();
      expect(await setPfp(C, second)).toEqual(first);
      const [{ loadout }] = await sql('select loadout from public.profiles where id = $1', [C]);
      expect(loadout.pfp).toEqual(second);
      expect(loadout.hair).toBe('bob');
      expect(await setPfp(C, null)).toEqual(second);
      expect((await sql('select loadout from public.profiles where id = $1', [C]))[0].loadout).not.toHaveProperty('pfp');
    });

    it('bentuk pfp salah / user nggak ada ditolak', async () => {
      for (const bad of [{ kind: 'gif', url: 'x' }, { kind: 'upload' }, { kind: 'upload', url: 'x', extra: 1 }, { kind: 'upload', url: 5 }, []]) {
        expect(await service((q) => errorCode(() => q('select public.set_pfp($1, $2::jsonb)', [C, JSON.stringify(bad)]))), JSON.stringify(bad)).toBe(INVALID);
      }
      expect(await service((q) => errorCode(() => q("select public.set_pfp('00000000-0000-4000-8000-000000000999', null)")))).toBe('P0002');
    });
  });

  describe('refund sebelum "paid"', () => {
    let premiumId = '';
    const grant = (event: string, order: string) =>
      service(async (q) => (await q("select public.billing_grant($1, 'order.paid', $2, 'prod_star', $3) as r", [event, A, order])).rows[0].r);
    const revoke = (event: string, order: string) =>
      service(async (q) => (await q("select public.billing_revoke($1, 'order.refunded', $2) as r", [event, order])).rows[0].r);
    const owned = async () => (await sql('select count(*)::int as n from public.inventory where user_id = $1 and item_id = $2', [A, premiumId]))[0].n;

    beforeAll(async () => {
      premiumId = (
        await db.query(
          "insert into public.items (slug, name_key, kind, rarity, source, premium, rig2d) values ('star-frame', 'item.starFrame', 'decoration', 'epic', 'shop', true, '{\"socket\": \"aura\", \"value\": \"star-frame\"}') returning id",
        )
      ).rows[0].id;
      await db.query("insert into public.products (sku, polar_product_id, item_id, price_cents, currency, active) values ('star-frame', 'prod_star', $1, 299, 'USD', true)", [premiumId]);
    });

    it('refund duluan -> tombstone; "paid" telat nggak ngasih entitlement & item; kiriman ulang tetap duplicate', async () => {
      expect(await revoke('evt_r1', 'ord_early')).toBe('unknown_order');
      expect(await sql("select provider, order_id, event_id from public.billing_refunded_orders where order_id = 'ord_early'")).toEqual([
        { provider: 'polar', order_id: 'ord_early', event_id: 'evt_r1' },
      ]);
      expect(await grant('evt_p1', 'ord_early')).toBe('refunded_before_paid');
      expect(await grant('evt_p1', 'ord_early')).toBe('duplicate');
      expect(await grant('evt_p2', 'ord_early')).toBe('refunded_before_paid');
      expect(await sql("select 1 from public.entitlements where provider_order_id = 'ord_early'")).toEqual([]);
      expect(await owned()).toBe(0);
      expect(await sql("select result from public.webhook_events where event_id = 'evt_p1'")).toEqual([{ result: 'refunded_before_paid' }]);
      // Refund kedua buat order yang sama (event beda) tetap aman.
      expect(await revoke('evt_r2', 'ord_early')).toBe('unknown_order');
    });

    it('alur normal tetap: paid -> item, refund -> dicabut, tanpa tombstone', async () => {
      expect(await grant('evt_p3', 'ord_normal')).toBe('granted');
      expect(await owned()).toBe(1);
      expect(await revoke('evt_r3', 'ord_normal')).toBe('revoked');
      expect(await owned()).toBe(0);
      expect(await sql("select 1 from public.billing_refunded_orders where order_id = 'ord_normal'")).toEqual([]);
    });
  });

  describe('privacy, locale, time_zone', () => {
    const privacyOf = async (user: string) => (await sql('select privacy from public.profiles where id = $1', [user]))[0].privacy;

    it('akun baru (belum dikonfirmasi 18+) = privat, nggak di Lobi, tanpa chat', async () => {
      expect(await privacyOf(A)).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' });
    });

    it('di bawah 18 nggak bisa publik, dari client maupun server', async () => {
      const open = JSON.stringify({ showInLobby: true, shelf: 'public', chat: 'requests' });
      await as(db, 'authenticated', A, (q) => q('update public.profiles set privacy = $1::jsonb where id = $2', [open, A]), { commit: true });
      expect(await privacyOf(A)).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' });
      await service((q) => q('update public.profiles set privacy = $1::jsonb where id = $2', [open, A]));
      expect(await privacyOf(A)).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' });
    });

    it('18+ boleh atur sendiri', async () => {
      await service((q) => q('update public.profiles set is_adult = true where id = $1', [B]));
      const open = { showInLobby: true, shelf: 'public', chat: 'requests' };
      await as(db, 'authenticated', B, (q) => q('update public.profiles set privacy = $1::jsonb where id = $2', [JSON.stringify(open), B]), { commit: true });
      expect(await privacyOf(B)).toEqual(open);
    });

    it.each([
      ['key kurang', { showInLobby: true, shelf: 'public' }],
      ['key lebih', { showInLobby: true, shelf: 'public', chat: 'mutuals', extra: 'x'.repeat(10) }],
      ['tipe salah', { showInLobby: 'yes', shelf: 'public', chat: 'mutuals' }],
      ['nilai shelf salah', { showInLobby: false, shelf: 'everyone', chat: 'mutuals' }],
      ['nilai chat salah', { showInLobby: false, shelf: 'public', chat: 'everyone' }],
      ['bukan objek', ['public']],
    ])('privacy %s ditolak', async (_, value) => {
      const code = await as(db, 'authenticated', B, (q) => errorCode(() => q('update public.profiles set privacy = $1::jsonb where id = $2', [JSON.stringify(value), B])));
      expect(code).toBe(CHECK);
    });

    it.each([
      ['locale', 'en-US', true],
      ['locale', 'zh-Hant-TW', true],
      ['locale', 'en_US', false],
      ['locale', '<script>', false],
      ['time_zone', 'Asia/Jakarta', true],
      ['time_zone', 'America/Argentina/Buenos_Aires', true],
      ['time_zone', 'Etc/GMT+7', true],
      ['time_zone', 'Asia Jakarta', false],
      ['time_zone', "x'; drop", false],
    ])('%s = %s -> boleh: %s', async (column, value, ok) => {
      const code = await as(db, 'authenticated', B, (q) => errorCode(() => q(`update public.profiles set ${column} = $1 where id = $2`, [value, B])));
      expect(code).toBe(ok ? null : CHECK);
    });
  });

  describe('batas 20.000 tontonan per user', () => {
    beforeAll(async () => {
      await db.query("insert into public.films (tmdb_id, title) select g, 'Film ' || g from generate_series(1, 20002) g on conflict do nothing");
    });

    it('20.000 boleh (upsert ulang juga), 20.001 ditolak', async () => {
      await db.query("insert into public.watches (user_id, tmdb_id, source) select $1, g, 'zip' from generate_series(1, 20000) g", [C]);
      // Upsert baris yang udah ada (import ZIP ulang) tetap jalan di batas.
      await as(
        db,
        'authenticated',
        C,
        (q) => q("insert into public.watches (user_id, tmdb_id, rating, source) values ($1, 1, 4.5, 'zip'), ($1, 2, 3, 'zip') on conflict (user_id, tmdb_id) do update set rating = excluded.rating", [C]),
        { commit: true },
      );
      expect((await sql('select rating from public.watches where user_id = $1 and tmdb_id = 1', [C]))[0].rating).toBe('4.5');
      const over = await as(db, 'authenticated', C, (q) =>
        errorCode(() => q("insert into public.watches (user_id, tmdb_id, source) values ($1, 20001, 'zip') on conflict (user_id, tmdb_id) do update set rating = excluded.rating", [C])),
      );
      expect(over).toBe(CHECK);
      expect(await errorCode(() => db.query("insert into public.watches (user_id, tmdb_id, source) values ($1, 20002, 'zip')", [C]))).toBe(CHECK);
      expect((await sql('select count(*)::int as n from public.watches where user_id = $1', [C]))[0].n).toBe(20000);
    });

    it('user lain nggak kena batas user ini', async () => {
      await as(db, 'authenticated', A, (q) => q("insert into public.watches (user_id, tmdb_id, source) values ($1, 1, 'zip')", [A]), { commit: true });
      expect((await sql('select count(*)::int as n from public.watches where user_id = $1', [A]))[0].n).toBe(1);
    });
  });

  describe('kartu share publik butuh persetujuan dua anggota', () => {
    let blendId = '';
    let pendingId = '';
    const hash = (n: number) => n.toString(16).padStart(64, '0');
    const setChoice = (blend: string, side: string, choice: unknown) =>
      service(async (q) => (await q('select public.set_share_choice($1, $2, $3::jsonb) as s', [blend, side, JSON.stringify(choice)])).rows[0].s);

    beforeAll(async () => {
      blendId = (
        await db.query(
          `insert into public.blends (inviter_id, invitee_id, token_hash, expires_at, inviter_relationship, invitee_relationship, relationship, status, accepted_at)
           values ($1, $2, '${hash(31)}', now() + interval '7 days', 'bestie', 'bestie', 'bestie', 'accepted', now()) returning id`,
          [A, B],
        )
      ).rows[0].id;
      pendingId = (
        await db.query(`insert into public.blends (inviter_id, token_hash, expires_at, inviter_relationship) values ($1, '${hash(32)}', now() + interval '7 days', 'bestie') returning id`, [A])
      ).rows[0].id;
    });

    it('default: dua sisi belum setuju', async () => {
      const [{ share }] = await sql('select share from public.blends where id = $1', [blendId]);
      const closed = { public: false, hideRatings: true, hideUsernames: false };
      expect(share).toEqual({ a: closed, b: closed });
    });

    it('a dan b nyimpen barengan -> dua-duanya kesimpan', async () => {
      const choices = { a: { public: true, hideRatings: true, hideUsernames: false }, b: { public: true, hideRatings: false, hideUsernames: true } };
      await parallel(2, (c, i) => {
        const side = i === 0 ? 'a' : 'b';
        return c.query('select public.set_share_choice($1, $2, $3::jsonb)', [blendId, side, JSON.stringify(choices[side])]);
      });
      expect((await sql('select share from public.blends where id = $1', [blendId]))[0].share).toEqual(choices);
      expect(await setChoice(blendId, 'a', { ...CHOICE, public: false })).toEqual({ a: { ...CHOICE, public: false }, b: choices.b });
    });

    it('blend pending / nggak ada -> NULL', async () => {
      expect(await setChoice(pendingId, 'a', CHOICE)).toBeNull();
      expect(await setChoice('00000000-0000-4000-8000-000000000999', 'a', CHOICE)).toBeNull();
    });

    it.each([
      ['sisi salah', 'c', CHOICE],
      ['pilihan kurang key', 'a', { public: true, hideRatings: true }],
      ['pilihan key lebih', 'a', { ...CHOICE, extra: true }],
      ['pilihan tipe salah', 'b', { ...CHOICE, public: 'yes' }],
    ])('%s -> 22023', async (_, side, choice) => {
      expect(await service((q) => errorCode(() => q('select public.set_share_choice($1, $2, $3::jsonb)', [blendId, side, JSON.stringify(choice)])))).toBe(INVALID);
    });

    it('bentuk share yang salah ditolak constraint (juga buat server)', async () => {
      for (const bad of [CHOICE, { a: CHOICE }, { a: CHOICE, b: CHOICE, c: CHOICE }, { a: CHOICE, b: { public: true } }]) {
        expect(await errorCode(() => db.query('update public.blends set share = $1::jsonb where id = $2', [JSON.stringify(bad), blendId])), JSON.stringify(bad)).toBe(CHECK);
      }
    });
  });
});
