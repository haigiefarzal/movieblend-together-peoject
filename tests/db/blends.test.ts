import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/** RLS tabel blends & blend_shelves: cuma anggota, invitee baru bisa lihat setelah setuju, client nggak nulis. */
const url = process.env.DATABASE_URL;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const PENDING = '10000000-0000-4000-8000-000000000001';
const ACCEPTED = '10000000-0000-4000-8000-000000000002';
const DENIED = '42501';
const hash = (n: number) => String(n).repeat(64).slice(0, 64);

describe.skipIf(!url)('RLS blends', () => {
  const db = new pg.Client({ connectionString: url });

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await db.query("insert into auth.users (id) values ($1), ($2), ($3)", [A, B, C]);
    await db.query(
      `insert into public.blends (id, inviter_id, token_hash, expires_at, inviter_relationship) values ($1, $2, $3, now() + interval '7 days', 'bestie')`,
      [PENDING, A, hash(1)],
    );
    await db.query(
      `insert into public.blends (id, inviter_id, invitee_id, token_hash, expires_at, inviter_relationship, invitee_relationship, relationship, status, accepted_at, score, confidence)
       values ($1, $2, $3, $4, now() + interval '7 days', 'partner', 'partner', 'partner', 'accepted', now(), 88.5, 'high')`,
      [ACCEPTED, A, B, hash(2)],
    );
    await db.query(`insert into public.blend_shelves (blend_id, shelves) values ($1, '{"watchTogether": []}')`, [ACCEPTED]);
  });

  afterAll(async () => {
    await db.end();
  });

  const visible = (user: string) =>
    as(db, 'authenticated', user, async (q) => (await q('select id from public.blends order by id')).rows.map((r) => r.id));

  it('pengundang lihat undangan pending + blend-nya', async () => {
    expect(await visible(A)).toEqual([PENDING, ACCEPTED]);
  });

  it('yang diundang cuma lihat blend yang udah dia setujui; orang lain nggak lihat apa-apa', async () => {
    expect(await visible(B)).toEqual([ACCEPTED]);
    expect(await visible(C)).toEqual([]);
    const anon = await as(db, 'anon', null, (q) => errorCode(() => q('select id from public.blends')));
    expect(anon).toBe(DENIED);
  });

  it('kolom token_hash nggak bisa dibaca client, bahkan oleh pengundang', async () => {
    const code = await as(db, 'authenticated', A, (q) => errorCode(() => q('select token_hash from public.blends')));
    expect(code).toBe(DENIED);
  });

  it('client nggak bisa bikin, ubah, atau hapus blend langsung (semua lewat API)', async () => {
    for (const sql of [
      `insert into public.blends (inviter_id, token_hash, expires_at, inviter_relationship) values ('${A}', '${hash(3)}', now(), 'bestie')`,
      `update public.blends set score = 100 where id = '${ACCEPTED}'`,
      `update public.blends set invitee_id = '${C}', status = 'accepted' where id = '${PENDING}'`,
      `delete from public.blends where id = '${ACCEPTED}'`,
    ]) {
      expect(await as(db, 'authenticated', A, (q) => errorCode(() => q(sql))), sql).toBe(DENIED);
    }
  });

  it('rak cuma bisa dibaca dua anggota blend yang udah jadi', async () => {
    const rows = (user: string) => as(db, 'authenticated', user, async (q) => (await q('select blend_id from public.blend_shelves')).rows.length);
    expect(await rows(A)).toBe(1);
    expect(await rows(B)).toBe(1);
    expect(await rows(C)).toBe(0);
    expect(await as(db, 'authenticated', A, (q) => errorCode(() => q(`insert into public.blend_shelves (blend_id, shelves) values ('${PENDING}', '{}')`)))).toBe(DENIED);
  });

  it('accepted wajib punya invitee + relationship; nggak bisa ngundang diri sendiri', async () => {
    const check = await as(db, 'service_role', null, (q) => errorCode(() => q(`update public.blends set status = 'accepted' where id = '${PENDING}'`)));
    expect(check).toBe('23514');
    const self = await as(db, 'service_role', null, (q) =>
      errorCode(() => q(`insert into public.blends (inviter_id, invitee_id, token_hash, expires_at, inviter_relationship) values ('${A}', '${A}', '${hash(4)}', now(), 'bestie')`)),
    );
    expect(self).toBe('23514');
  });

  it('hapus blend -> rak ikut kehapus (cascade)', async () => {
    await as(db, 'service_role', null, async (q) => {
      await q(`delete from public.blends where id = '${ACCEPTED}'`);
      expect((await q('select count(*)::int as n from public.blend_shelves')).rows[0].n).toBe(0);
    });
  });
});
