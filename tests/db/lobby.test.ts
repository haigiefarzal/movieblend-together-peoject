import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, errorCode, resetDatabase } from './harness';

/**
 * A7 Lobi: umur, RLS tabel sosial, aturan di bawah 18, blokir, chat, auto-mute, kapasitas instance, Realtime Authorization.
 *   DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
 */
const url = process.env.DATABASE_URL;
const DENIED = '42501';

const uid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
// 1..9 = pemeran utama, 100..140 = pengisi ruang (tes kapasitas).
const ADULT_A = uid(1);
const ADULT_B = uid(2);
const ADULT_C = uid(3);
const MINOR = uid(4);
const CHILD = uid(5);
const NO_AGE = uid(6);
const UNVERIFIED = uid(7);
const ADULT_D = uid(8);
const ADULT_E = uid(9);
const year = new Date().getUTCFullYear();

type Json = Record<string, unknown>;

describe.skipIf(!url)('lobi (A7)', () => {
  const db = new pg.Client({ connectionString: url });
  const sql = async (text: string, params?: unknown[]) => (await db.query(text, params)).rows;
  /** Panggil fungsi server (service role, commit). */
  const rpc = async (call: string, params: unknown[] = []): Promise<Json> =>
    as(db, 'service_role', null, async (q) => (await q(`select ${call} as r`, params)).rows[0].r as Json, { commit: true });

  const makeUsers = async (ids: string[]) => {
    for (const id of ids) await db.query('insert into auth.users (id, email) values ($1, $2) on conflict do nothing', [id, `${id.slice(-4)}@example.test`]);
  };
  const setAdult = async (id: string, birthYear = year - 30) => rpc('public.set_birth_year($1, $2)', [id, birthYear]);

  beforeAll(async () => {
    await db.connect();
    await resetDatabase(db);
    await makeUsers([ADULT_A, ADULT_B, ADULT_C, MINOR, CHILD, NO_AGE, UNVERIFIED, ADULT_D, ADULT_E]);
    // Username terverifikasi (dalam aplikasi lewat bukti MB-XXXX).
    for (const [id, name] of [
      [ADULT_A, 'ada'],
      [ADULT_B, 'bima'],
      [ADULT_C, 'cici'],
      [MINOR, 'mira'],
      [CHILD, 'kid'],
      [NO_AGE, 'noage'],
      [ADULT_D, 'dodi'],
      [ADULT_E, 'eka'],
    ])
      await db.query('update public.profiles set username = $2, verified = true where id = $1', [id, name]);
    // UNVERIFIED sengaja tanpa username: constraint profiles_username_needs_verified nolak username tanpa verifikasi.
  });

  afterAll(async () => {
    await db.end();
  });

  describe('konfirmasi umur', () => {
    it('dewasa, anak 13–17, dan di bawah 13', async () => {
      expect(await setAdult(ADULT_A)).toEqual({ status: 'ok', isAdult: true });
      expect(await rpc('public.set_birth_year($1, $2)', [MINOR, year - 15])).toEqual({ status: 'ok', isAdult: false });
      expect(await rpc('public.set_birth_year($1, $2)', [CHILD, year - 10])).toEqual({ status: 'too_young', isAdult: false });
      const [child] = await sql('select birth_year, age_confirmed_at is not null as locked, is_adult from public.profiles where id = $1', [CHILD]);
      expect(child).toEqual({ birth_year: null, locked: true, is_adult: false });
    });

    it('konservatif: yang baru genap 18 tahun ini masih dianggap di bawah 18', async () => {
      await makeUsers([uid(50)]);
      expect(await rpc('public.set_birth_year($1, $2)', [uid(50), year - 18])).toEqual({ status: 'ok', isAdult: false });
    });

    it('cuma sekali; tahun ngawur ditolak', async () => {
      expect(await setAdult(ADULT_A, year - 40)).toEqual({ status: 'already_set' });
      expect(await setAdult(CHILD, year - 30)).toEqual({ status: 'already_set' });
      await makeUsers([uid(51)]);
      expect(await errorCode(() => rpc('public.set_birth_year($1, $2)', [uid(51), year + 1]))).toBe('22023');
      expect(await errorCode(() => rpc('public.set_birth_year($1, $2)', [uid(51), 1800]))).toBe('22023');
    });

    it('client nggak bisa nulis umur sendiri / manggil fungsinya', async () => {
      for (const statement of [
        'update public.profiles set birth_year = 1990 where id = $1',
        'update public.profiles set age_confirmed_at = now() where id = $1',
        'update public.profiles set is_adult = true where id = $1',
      ])
        expect(await as(db, 'authenticated', MINOR, (q) => errorCode(() => q(statement, [MINOR])))).toBe(DENIED);
      expect(await as(db, 'authenticated', NO_AGE, (q) => errorCode(() => q('select public.set_birth_year($1, 1990)', [NO_AGE])))).toBe(DENIED);
    });

    it('refresh_adults naikin yang udah lewat 18', async () => {
      await makeUsers([uid(52)]);
      await rpc('public.set_birth_year($1, $2)', [uid(52), year - 16]);
      // Simulasi waktu jalan: tahun lahir digeser mundur langsung di database.
      await db.query('update public.profiles set birth_year = $2 where id = $1', [uid(52), year - 25]);
      expect(await rpc('public.refresh_adults()')).toBeGreaterThanOrEqual(1);
      expect((await sql('select is_adult from public.profiles where id = $1', [uid(52)]))[0]).toEqual({ is_adult: true });
    });

    it('di bawah 18 privasinya tetap dikunci', async () => {
      const [m] = await sql('select privacy from public.profiles where id = $1', [MINOR]);
      expect(m.privacy).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' });
      await db.query(`update public.profiles set privacy = '{"showInLobby": true, "shelf": "public", "chat": "requests"}' where id = $1`, [MINOR]);
      const [after] = await sql('select privacy from public.profiles where id = $1', [MINOR]);
      expect(after.privacy).toEqual({ showInLobby: false, shelf: 'private', chat: 'nobody' });
    });
  });

  describe('tabel & fungsi Lobi tertutup buat client', () => {
    const tables = ['lobby_rooms', 'lobby_sessions', 'follows', 'blocks', 'chat_requests', 'chat_messages', 'reports', 'lobby_mutes'];

    it.each(tables)('%s: anon nggak bisa baca', async (table) => {
      expect(await as(db, 'anon', null, (q) => errorCode(() => q(`select * from public.${table}`)))).toBe(DENIED);
    });

    it.each(tables)('%s: authenticated nggak bisa nulis', async (table) => {
      expect(await as(db, 'authenticated', ADULT_A, (q) => errorCode(() => q(`delete from public.${table}`)))).toBe(DENIED);
      expect(await as(db, 'authenticated', ADULT_A, (q) => errorCode(() => q(`update public.${table} set ${table === 'lobby_rooms' ? 'active' : 'created_at'} = ${table === 'lobby_rooms' ? 'false' : 'now()'}`)))).not.toBeNull();
    });

    it('lobby_rooms nggak kebaca client sama sekali', async () => {
      expect(await as(db, 'authenticated', ADULT_A, (q) => errorCode(() => q('select * from public.lobby_rooms')))).toBe(DENIED);
    });

    it.each([
      `lobby_join('${uid(1)}', 'main', null, 120)`,
      `social_follow('${uid(1)}', '${uid(2)}')`,
      `social_block('${uid(1)}', '${uid(2)}')`,
      `social_unblock('${uid(1)}', '${uid(2)}')`,
      `chat_request_create('${uid(1)}', '${uid(2)}')`,
      `chat_request_respond('${uid(2)}', '${uid(1)}', true)`,
      `chat_send('${uid(1)}', '${uid(2)}', 'hi', false)`,
      `report_create('${uid(1)}', '${uid(2)}', 'lobby', 'spam', null, null)`,
      'refresh_adults()',
      `is_blocked_pair('${uid(1)}', '${uid(2)}')`,
      'lobby_room_online()',
    ])('%s ditolak buat anon & authenticated', async (call) => {
      expect(await as(db, 'anon', null, (q) => errorCode(() => q(`select public.${call}`)))).toBe(DENIED);
      expect(await as(db, 'authenticated', ADULT_A, (q) => errorCode(() => q(`select public.${call}`)))).toBe(DENIED);
    });
  });

  describe('masuk ruang', () => {
    beforeAll(async () => {
      for (const id of [ADULT_B, ADULT_C, ADULT_D, ADULT_E]) await setAdult(id);
      await setAdult(UNVERIFIED);
    });

    it('syarat: umur dikonfirmasi, 13+, username terverifikasi, ruang ada', async () => {
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [NO_AGE, 'main'])).toEqual({ status: 'age_required' });
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [CHILD, 'main'])).toEqual({ status: 'lobby_closed' });
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [UNVERIFIED, 'main'])).toEqual({ status: 'needs_verification' });
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_A, 'nope'])).toEqual({ status: 'room_not_found' });
    });

    it('anak 13–17 boleh masuk (emote + Ajak Blend)', async () => {
      expect(await rpc('public.lobby_join($1, $2, $3, 120)', [MINOR, 'trailer', 'eclectic'])).toMatchObject({ status: 'ok', topic: 'lobby:trailer:1' });
    });

    it('instance maks 30; yang ke-31 dapat instance baru; pindah ruang = sesi lama hilang', async () => {
      const fillers = Array.from({ length: 30 }, (_, i) => uid(100 + i));
      await makeUsers(fillers);
      for (const id of fillers) {
        await db.query("update public.profiles set username = $2, verified = true where id = $1", [id, `f${id.slice(-3)}`]);
        await setAdult(id);
        expect(await rpc('public.lobby_join($1, $2, null, 120)', [id, 'horror'])).toMatchObject({ status: 'ok', instance: 1 });
      }
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_E, 'horror'])).toMatchObject({ status: 'ok', instance: 2, topic: 'lobby:horror:2' });
      const [{ n }] = await sql("select count(*)::int as n from public.lobby_sessions where room_id = 'horror' and instance = 1");
      expect(n).toBe(30);
      // Satu pengisi pindah ruang: kursinya di horror:1 kosong lagi.
      await rpc('public.lobby_join($1, $2, null, 120)', [fillers[0], 'animation']);
      expect(await sql('select room_id from public.lobby_sessions where user_id = $1', [fillers[0]])).toEqual([{ room_id: 'animation' }]);
    });

    it('sesi kedaluwarsa nggak dihitung (dan dibersihin pas ada yang masuk)', async () => {
      await db.query("update public.lobby_sessions set expires_at = now() - interval '1 minute' where room_id = 'horror' and instance = 1");
      // horror:1 kosong (semua kedaluwarsa), horror:2 ada ADULT_E: masuk ke yang ada orangnya.
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_D, 'horror'])).toMatchObject({ status: 'ok', instance: 2 });
      expect(await sql("select 1 from public.lobby_sessions where room_id = 'horror' and instance = 1")).toEqual([]);
    });

    it('yang saling blokir nggak ditaruh satu instance', async () => {
      await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_A, 'main']);
      await rpc('public.social_block($1, $2)', [ADULT_C, ADULT_A]);
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_C, 'main'])).toMatchObject({ status: 'ok', instance: 2 });
      expect(await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_B, 'main'])).toMatchObject({ status: 'ok', instance: 1 });
      await rpc('public.social_unblock($1, $2)', [ADULT_C, ADULT_A]);
    });

    it('user cuma bisa baca sesinya sendiri', async () => {
      const rows = await as(db, 'authenticated', ADULT_A, async (q) => (await q('select user_id from public.lobby_sessions')).rows);
      expect(rows).toEqual([{ user_id: ADULT_A }]);
    });
  });

  describe('Realtime Authorization', () => {
    /** Coba terima (select) & kirim (insert) di topic tertentu sebagai user. */
    const probe = (user: string, topic: string, extension = 'broadcast') =>
      as(db, 'authenticated', user, async (q) => {
        await q("select set_config('realtime.topic', $1, true)", [topic]);
        // Insert yang ditolak bikin transaksi gagal: dibungkus savepoint biar select sesudahnya tetap jalan.
        await q('savepoint probe');
        const send = await errorCode(() => q("insert into realtime.messages (topic, extension, event, payload) values ($1, $2, 'move', '{}')", [topic, extension]));
        await q(send === null ? 'release savepoint probe' : 'rollback to savepoint probe');
        const receive = Number((await q("select count(*)::int as n from realtime.messages where event = 'seed' and extension = $1", [extension])).rows[0].n) > 0;
        return { send: send === null, receive };
      });

    beforeAll(async () => {
      // Pesan "ada" di tabel per jenis (service role nembus RLS), biar select bisa ngebedain boleh / nggak
      // (Realtime asli ngecek pakai baris dengan jenis yang sama).
      await as(
        db,
        'service_role',
        null,
        (q) => q("insert into realtime.messages (topic, extension, event) values ('seed', 'broadcast', 'seed'), ('seed', 'presence', 'seed'), ('seed', 'postgres_changes', 'seed')"),
        { commit: true },
      );
      await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_A, 'main']);
    });

    it('instance sendiri: boleh terima & kirim (broadcast + presence)', async () => {
      const [{ topic }] = await sql('select topic from public.lobby_sessions where user_id = $1', [ADULT_A]);
      expect(await probe(ADULT_A, topic)).toEqual({ send: true, receive: true });
      expect(await probe(ADULT_A, topic, 'presence')).toEqual({ send: true, receive: true });
      expect(await probe(ADULT_A, topic, 'postgres_changes')).toEqual({ send: false, receive: false });
    });

    it('instance orang lain / ruang lain: ditolak', async () => {
      expect(await probe(ADULT_A, 'lobby:horror:1')).toEqual({ send: false, receive: false });
      expect(await probe(NO_AGE, 'lobby:main:1')).toEqual({ send: false, receive: false });
    });

    it('topic :sys cuma bisa diterima (yang nulis cuma server)', async () => {
      const [{ topic }] = await sql('select topic from public.lobby_sessions where user_id = $1', [ADULT_A]);
      expect(await probe(ADULT_A, `${topic}:sys`)).toEqual({ send: false, receive: true });
      expect(await probe(ADULT_A, `${topic}:sys`, 'presence')).toEqual({ send: false, receive: false });
    });

    it('kotak masuk user:<uid> cuma pemiliknya, dan nggak bisa dikirimin client', async () => {
      expect(await probe(ADULT_B, `user:${ADULT_B}`)).toEqual({ send: false, receive: true });
      expect(await probe(ADULT_A, `user:${ADULT_B}`)).toEqual({ send: false, receive: false });
    });

    // Cuma kebijakannya: Realtime ngecek pas join channel / refresh token, jadi channel yang udah join baru putus
    // pas token di-refresh (risiko yang diterima, docs/security.md).
    it('sesi kedaluwarsa = join channel baru ditolak', async () => {
      const [{ topic }] = await sql('select topic from public.lobby_sessions where user_id = $1', [ADULT_A]);
      await db.query("update public.lobby_sessions set expires_at = now() - interval '1 second' where user_id = $1", [ADULT_A]);
      expect(await probe(ADULT_A, topic)).toEqual({ send: false, receive: false });
      await db.query("update public.lobby_sessions set expires_at = now() + interval '2 minutes' where user_id = $1", [ADULT_A]);
    });

    it('anon ditolak', async () => {
      const result = await as(db, 'anon', null, (q) => errorCode(() => q('select * from realtime.messages')));
      expect(result).toBe(DENIED);
    });
  });

  describe('follow', () => {
    it('dewasa ke dewasa; saling follow = mutual', async () => {
      expect(await rpc('public.social_follow($1, $2)', [ADULT_A, ADULT_B])).toEqual({ status: 'ok', follow: 'following' });
      expect(await rpc('public.social_follow($1, $2)', [ADULT_B, ADULT_A])).toEqual({ status: 'ok', follow: 'mutual' });
      expect(await rpc('public.social_follow($1, $2)', [ADULT_A, ADULT_B])).toEqual({ status: 'ok', follow: 'mutual' });
    });

    it('di bawah 18 nggak bisa follow / di-follow; target anak = not_found (umur nggak bocor)', async () => {
      expect(await rpc('public.social_follow($1, $2)', [MINOR, ADULT_A])).toEqual({ status: 'adults_only' });
      expect(await rpc('public.social_follow($1, $2)', [ADULT_A, MINOR])).toEqual({ status: 'not_found' });
    });

    it('diri sendiri / belum terverifikasi (dua arah)', async () => {
      expect(await rpc('public.social_follow($1, $2)', [ADULT_A, ADULT_A])).toEqual({ status: 'invalid_target' });
      expect(await rpc('public.social_follow($1, $2)', [ADULT_A, UNVERIFIED])).toEqual({ status: 'not_found' });
      expect(await rpc('public.social_follow($1, $2)', [UNVERIFIED, ADULT_A])).toEqual({ status: 'needs_verification' });
    });

    it('RLS: kebaca dua pihak, nggak kebaca orang ketiga', async () => {
      const seen = (user: string) => as(db, 'authenticated', user, async (q) => (await q('select follower_id from public.follows')).rows.length);
      expect(await seen(ADULT_A)).toBe(2);
      expect(await seen(ADULT_B)).toBe(2);
      expect(await seen(ADULT_D)).toBe(0);
    });
  });

  describe('chat', () => {
    let chatId = '';

    beforeAll(async () => {
      await db.query(`update public.profiles set privacy = '{"showInLobby": true, "shelf": "public", "chat": "requests"}' where id = any($1)`, [[ADULT_B, ADULT_D, ADULT_E]]);
    });

    it('privacy.chat: nobody tutup, mutuals butuh saling follow', async () => {
      // ADULT_A masih privasi bawaan (chat: nobody, dari waktu dia masih dianggap < 18).
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_B, ADULT_A])).toEqual({ status: 'chat_closed' });
      await db.query(`update public.profiles set privacy = '{"showInLobby": true, "shelf": "public", "chat": "mutuals"}' where id = $1`, [ADULT_C]);
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_D, ADULT_C])).toEqual({ status: 'chat_closed' });
    });

    it('di bawah 18 nggak bisa minta / diminta chat; penerima anak = not_found; peminta wajib terverifikasi', async () => {
      expect(await rpc('public.chat_request_create($1, $2)', [MINOR, ADULT_B])).toEqual({ status: 'adults_only' });
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_B, MINOR])).toEqual({ status: 'not_found' });
      expect(await rpc('public.chat_request_create($1, $2)', [UNVERIFIED, ADULT_B])).toEqual({ status: 'needs_verification' });
    });

    it('minta -> pending; minta lagi = id sama; nggak bisa kirim pesan sebelum diterima', async () => {
      const first = await rpc('public.chat_request_create($1, $2)', [ADULT_D, ADULT_B]);
      expect(first).toMatchObject({ status: 'pending', created: true });
      chatId = String(first.id);
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_D, ADULT_B])).toEqual({ status: 'pending', id: chatId });
      expect(await rpc('public.chat_send($1, $2, $3, false)', [ADULT_D, chatId, 'hai'])).toEqual({ status: 'not_found' });
    });

    it('cuma penerima yang bisa jawab; diterima -> bisa ngobrol dua arah', async () => {
      expect(await rpc('public.chat_request_respond($1, $2, true)', [ADULT_D, chatId])).toEqual({ status: 'not_found' });
      expect(await rpc('public.chat_request_respond($1, $2, true)', [ADULT_B, chatId])).toEqual({ status: 'accepted', fromId: ADULT_D });
      expect(await rpc('public.chat_send($1, $2, $3, false)', [ADULT_D, chatId, 'hai bima'])).toMatchObject({ status: 'ok', toId: ADULT_B });
      expect(await rpc('public.chat_send($1, $2, $3, false)', [ADULT_B, chatId, 'halo dodi'])).toMatchObject({ status: 'ok', toId: ADULT_D });
      expect(await rpc('public.chat_send($1, $2, $3, false)', [ADULT_E, chatId, 'nyelonong'])).toEqual({ status: 'not_found' });
    });

    it('RLS: pesan cuma kebaca dua anggota', async () => {
      const count = (user: string) => as(db, 'authenticated', user, async (q) => (await q('select id from public.chat_messages')).rows.length);
      expect(await count(ADULT_D)).toBe(2);
      expect(await count(ADULT_B)).toBe(2);
      expect(await count(ADULT_E)).toBe(0);
    });

    it('pesan > 500 karakter ditolak database', async () => {
      expect(await errorCode(() => rpc('public.chat_send($1, $2, $3, false)', [ADULT_D, chatId, 'x'.repeat(501)]))).toBe('23514');
    });

    it('dua-duanya minta barengan -> langsung diterima', async () => {
      const ask = await rpc('public.chat_request_create($1, $2)', [ADULT_E, ADULT_D]);
      expect(ask).toMatchObject({ status: 'pending', created: true });
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_D, ADULT_E])).toEqual({ status: 'accepted', id: ask.id, autoAccepted: true });
    });

    it('ditolak: yang minta nggak bisa minta lagi, yang nolak bisa minta balik', async () => {
      await makeUsers([uid(60)]);
      await db.query("update public.profiles set username = 'gina', verified = true where id = $1", [uid(60)]);
      await setAdult(uid(60));
      await db.query(`update public.profiles set privacy = '{"showInLobby": true, "shelf": "public", "chat": "requests"}' where id = $1`, [uid(60)]);
      const ask = await rpc('public.chat_request_create($1, $2)', [uid(60), ADULT_E]);
      expect(await rpc('public.chat_request_respond($1, $2, false)', [ADULT_E, ask.id])).toEqual({ status: 'declined', fromId: uid(60) });
      expect(await rpc('public.chat_request_create($1, $2)', [uid(60), ADULT_E])).toEqual({ status: 'chat_closed' });
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_E, uid(60)])).toMatchObject({ status: 'pending', id: ask.id, created: true });
    });

    it('blokir: obrolan hilang buat dua-duanya, nggak bisa kirim, follow putus, nggak bisa minta lagi', async () => {
      await rpc('public.social_follow($1, $2)', [ADULT_D, ADULT_B]);
      expect(await rpc('public.social_block($1, $2)', [ADULT_B, ADULT_D])).toMatchObject({ status: 'ok' });
      expect(await rpc('public.chat_send($1, $2, $3, false)', [ADULT_D, chatId, 'masih?'])).toEqual({ status: 'not_found' });
      expect(await rpc('public.chat_request_create($1, $2)', [ADULT_D, ADULT_B])).toEqual({ status: 'not_found' });
      expect(await rpc('public.social_follow($1, $2)', [ADULT_D, ADULT_B])).toEqual({ status: 'not_found' });
      expect(await sql('select 1 from public.follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)', [ADULT_B, ADULT_D])).toEqual([]);
      const visible = (user: string) => as(db, 'authenticated', user, async (q) => (await q('select id from public.chat_requests where id = $1', [chatId])).rows.length);
      expect(await visible(ADULT_D)).toBe(0);
      expect(await visible(ADULT_B)).toBe(0);
      // Yang diblokir nggak bisa lihat dia diblokir.
      expect(await as(db, 'authenticated', ADULT_D, async (q) => (await q('select * from public.blocks')).rows)).toEqual([]);
      expect(await as(db, 'authenticated', ADULT_B, async (q) => (await q('select blocked_id from public.blocks')).rows)).toEqual([{ blocked_id: ADULT_D }]);
    });

    it('blokir pas satu instance: yang ngeblokir disuruh masuk lagi', async () => {
      await rpc('public.lobby_join($1, $2, null, 120)', [ADULT_E, 'animation']);
      await makeUsers([uid(61)]);
      await db.query("update public.profiles set username = 'hana', verified = true where id = $1", [uid(61)]);
      await setAdult(uid(61));
      const joined = await rpc('public.lobby_join($1, $2, null, 120)', [uid(61), 'animation']);
      const [{ topic }] = await sql('select topic from public.lobby_sessions where user_id = $1', [ADULT_E]);
      expect(joined.topic).toBe(topic);
      expect(await rpc('public.social_block($1, $2)', [uid(61), ADULT_E])).toEqual({ status: 'ok', rejoin: true });
      expect(await sql('select 1 from public.lobby_sessions where user_id = $1', [uid(61)])).toEqual([]);
    });
  });

  describe('lapor + auto-mute', () => {
    const target = ADULT_E;

    it('pelapor yang nggak pernah kontak sama target nggak dihitung buat auto-mute', async () => {
      // A, B, C beda ruang sama target dan nggak punya obrolan sama dia.
      for (const reporter of [ADULT_A, ADULT_B, ADULT_C])
        expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [reporter, target, 'lobby', 'spam'])).toMatchObject({ status: 'ok', muted: false });
      expect(await sql('select contact from public.reports where target_id = $1', [target])).toEqual([{ contact: false }, { contact: false }, { contact: false }]);
      expect(await sql('select 1 from public.lobby_mutes where user_id = $1', [target])).toEqual([]);
    });

    it('3 pelapor berbeda yang satu instance dalam 24 jam -> mute 24 jam; pelapor yang sama nggak dihitung dua kali', async () => {
      const [{ room_id: room, topic }] = await sql('select room_id, topic from public.lobby_sessions where user_id = $1', [target]);
      for (const id of [ADULT_A, ADULT_B, ADULT_C]) expect(await rpc('public.lobby_join($1, $2, null, 120)', [id, room])).toMatchObject({ status: 'ok', topic });
      expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_A, target, 'lobby', 'spam'])).toMatchObject({ status: 'ok', muted: false });
      expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_A, target, 'lobby', 'spam'])).toMatchObject({ muted: false });
      expect(await rpc('public.report_create($1, $2, $3, $4, null, $5)', [ADULT_B, target, 'lobby', 'harassment', 'ganggu'])).toMatchObject({ muted: false });
      expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_C, target, 'profile', 'impersonation'])).toMatchObject({ muted: true });
      const [mute] = await sql("select strikes, muted_until > now() + interval '23 hours' as long_enough, muted_until < now() + interval '25 hours' as not_too_long from public.lobby_mutes where user_id = $1", [target]);
      expect(mute).toEqual({ strikes: 1, long_enough: true, not_too_long: true });
    });

    it('lagi di-mute: nggak bisa emote-chat (kirim pesan / minta chat)', async () => {
      expect(await rpc('public.chat_request_create($1, $2)', [target, uid(60)])).toEqual({ status: 'muted' });
      const [{ id }] = await sql("select id from public.chat_requests where status = 'accepted' and (from_id = $1 or to_id = $1) limit 1", [target]);
      expect(await rpc('public.chat_send($1, $2, $3, false)', [target, id, 'halo'])).toEqual({ status: 'muted' });
    });

    it('strike kedua dalam 30 hari -> 7 hari', async () => {
      await db.query("update public.lobby_mutes set muted_until = now() - interval '1 minute', last_strike_at = now() - interval '2 days' where user_id = $1", [target]);
      await db.query("update public.reports set created_at = now() - interval '3 days' where target_id = $1", [target]);
      for (const reporter of [ADULT_A, ADULT_B]) await rpc('public.report_create($1, $2, $3, $4, null, null)', [reporter, target, 'lobby', 'spam']);
      expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [uid(60), target, 'lobby', 'spam'])).toMatchObject({ muted: true });
      const [mute] = await sql("select strikes, muted_until > now() + interval '6 days' as week from public.lobby_mutes where user_id = $1", [target]);
      expect(mute).toEqual({ strikes: 2, week: true });
    });

    it('laporan pesan: wajib pesan dari target di obrolan pelapor (disalin buat moderasi)', async () => {
      const [msg] = await sql('select id, request_id from public.chat_messages where sender_id = $1 limit 1', [ADULT_B]);
      // ADULT_D anggota obrolan itu (walau sekarang diblokir), ADULT_A bukan.
      expect(await rpc('public.report_create($1, $2, $3, $4, $5, null)', [ADULT_A, ADULT_B, 'chat', 'harassment', msg.id])).toEqual({ status: 'not_found' });
      const ok = await rpc('public.report_create($1, $2, $3, $4, $5, null)', [ADULT_D, ADULT_B, 'chat', 'harassment', msg.id]);
      expect(ok).toMatchObject({ status: 'ok' });
      expect((await sql('select message_snapshot from public.reports where id = $1', [ok.id]))[0]).toEqual({ message_snapshot: 'halo dodi' });
    });

    it('nggak bisa lapor diri sendiri; RLS: pelapor cuma lihat laporannya sendiri', async () => {
      expect(await rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_A, ADULT_A, 'lobby', 'spam'])).toEqual({ status: 'invalid_target' });
      const mine = await as(db, 'authenticated', ADULT_C, async (q) => (await q('select reporter_id from public.reports')).rows);
      expect(mine.length).toBeGreaterThan(0);
      expect(mine.every((r) => r.reporter_id === ADULT_C)).toBe(true);
      expect(await as(db, 'authenticated', target, async (q) => (await q('select * from public.reports')).rows)).toEqual([]);
    });

    it('enum alasan & konteks dijaga database', async () => {
      expect(await errorCode(() => rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_A, ADULT_B, 'lobby', 'meh']))).toBe('23514');
      expect(await errorCode(() => rpc('public.report_create($1, $2, $3, $4, null, null)', [ADULT_A, ADULT_B, 'dm', 'spam']))).toBe('23514');
    });
  });

  describe('retensi, ringkasan ops, hapus akun', () => {
    it('cleanup_expired ngehapus data Lobi yang lewat masa simpan', async () => {
      const [{ id: oldChat }] = await sql('select request_id as id from public.chat_messages limit 1');
      await db.query("update public.chat_messages set created_at = now() - interval '91 days' where request_id = $1", [oldChat]);
      await db.query("update public.lobby_sessions set expires_at = now() - interval '2 days' where user_id = $1", [ADULT_A]);
      await db.query("update public.reports set status = 'closed', closed_at = now() - interval '181 days' where reporter_id = $1", [ADULT_C]);
      const result = await rpc('public.cleanup_expired()');
      expect(result).toMatchObject({ lobbySessions: expect.any(Number), chatMessages: expect.any(Number), reports: expect.any(Number), newAdults: expect.any(Number) });
      expect(Number(result.chatMessages)).toBeGreaterThan(0);
      expect(await sql('select 1 from public.chat_messages where request_id = $1', [oldChat])).toEqual([]);
      expect(await sql('select 1 from public.lobby_sessions where user_id = $1', [ADULT_A])).toEqual([]);
      expect(await sql('select 1 from public.reports where reporter_id = $1', [ADULT_C])).toEqual([]);
    });

    it('ops_summary bawa angka Lobi', async () => {
      const summary = await rpc('public.ops_summary(15)');
      expect(summary.lobby).toMatchObject({ online: expect.any(Number), openReports: expect.any(Number), mutedNow: expect.any(Number) });
    });

    it('hapus akun = semua data Lobi ikut kehapus (cascade)', async () => {
      await db.query('delete from auth.users where id = $1', [ADULT_D]);
      for (const [table, column] of [
        ['follows', 'follower_id'],
        ['follows', 'followee_id'],
        ['blocks', 'blocked_id'],
        ['chat_requests', 'from_id'],
        ['chat_messages', 'sender_id'],
        ['reports', 'reporter_id'],
        ['lobby_sessions', 'user_id'],
      ])
        expect(await sql(`select 1 from public.${table} where ${column} = $1`, [ADULT_D])).toEqual([]);
    });
  });

  /** Review PR #5 (Orang B tiruan/haigie, 5 Des), migration 20261215000003_lobby_review_fix.sql. */
  describe('perbaikan review', () => {
    const P = uid(70);
    const Q = uid(71);
    const R = uid(72);
    const S = uid(73);
    const ask = (from: string, to: string) => rpc('public.chat_request_create($1, $2)', [from, to]);

    beforeAll(async () => {
      await makeUsers([P, Q, R, S]);
      for (const [id, name] of [
        [P, 'pia'],
        [Q, 'qori'],
        [R, 'rara'],
        [S, 'sena'],
      ] as const) {
        await db.query('update public.profiles set username = $2, verified = true where id = $1', [id, name]);
        await setAdult(id);
        await db.query(`update public.profiles set privacy = '{"showInLobby": true, "shelf": "public", "chat": "requests"}' where id = $1`, [id]);
      }
    });

    it('tolakan nggak bisa direset lewat blokir + buka blokir (dari pihak mana pun, blokir dua arah juga)', async () => {
      const first = await ask(P, Q);
      expect(await rpc('public.chat_request_respond($1, $2, false)', [Q, first.id])).toMatchObject({ status: 'declined' });
      expect(await ask(P, Q)).toEqual({ status: 'chat_closed' });

      // Yang ditolak blokir lalu buka blokir.
      await rpc('public.social_block($1, $2)', [P, Q]);
      expect(await ask(P, Q)).toEqual({ status: 'not_found' });
      await rpc('public.social_unblock($1, $2)', [P, Q]);
      expect(await ask(P, Q)).toEqual({ status: 'chat_closed' });

      // Yang nolak blokir lalu buka blokir.
      await rpc('public.social_block($1, $2)', [Q, P]);
      await rpc('public.social_unblock($1, $2)', [Q, P]);
      expect(await ask(P, Q)).toEqual({ status: 'chat_closed' });

      // Blokir dua arah: buka satu = masih diblokir; buka dua-duanya = tolakan balik, bukan baris baru.
      await rpc('public.social_block($1, $2)', [P, Q]);
      await rpc('public.social_block($1, $2)', [Q, P]);
      await rpc('public.social_unblock($1, $2)', [P, Q]);
      expect(await ask(P, Q)).toEqual({ status: 'not_found' });
      await rpc('public.social_unblock($1, $2)', [Q, P]);
      expect(await ask(P, Q)).toEqual({ status: 'chat_closed' });
      const [row] = await sql('select id, from_id, status, status_before_block from public.chat_requests where least(from_id, to_id) = least($1::uuid, $2::uuid) and greatest(from_id, to_id) = greatest($1::uuid, $2::uuid)', [P, Q]);
      expect(row).toEqual({ id: first.id, from_id: P, status: 'declined', status_before_block: null });
      // Yang nolak tetap bisa minta balik.
      expect(await ask(Q, P)).toMatchObject({ status: 'pending', id: first.id, created: true });
    });

    it('obrolan aktif sebelum blokir: buka blokir = mulai dari nol (kayak sebelumnya)', async () => {
      const req = await ask(R, S);
      await rpc('public.chat_request_respond($1, $2, true)', [S, req.id]);
      await rpc('public.social_block($1, $2)', [R, S]);
      const [blocked] = await sql('select status, status_before_block from public.chat_requests where id = $1', [req.id]);
      expect(blocked).toEqual({ status: 'blocked', status_before_block: 'accepted' });
      await rpc('public.social_unblock($1, $2)', [R, S]);
      expect(await sql('select 1 from public.chat_requests where id = $1', [req.id])).toEqual([]);
      expect(await ask(R, S)).toMatchObject({ status: 'pending', created: true });
    });

    it('minta chat dua arah barengan: yang kedua nunggu kunci lalu auto-accept (dulu unique violation -> 503)', async () => {
      await db.query('delete from public.chat_requests where least(from_id, to_id) = least($1::uuid, $2::uuid) and greatest(from_id, to_id) = greatest($1::uuid, $2::uuid)', [R, S]);
      const other = new pg.Client({ connectionString: url });
      await other.connect();
      try {
        await db.query('begin');
        await db.query('set local role service_role');
        const first = (await db.query('select public.chat_request_create($1, $2) as r', [R, S])).rows[0].r;
        expect(first).toMatchObject({ status: 'pending', created: true });
        let settled = false;
        const second = (async () => {
          await other.query('begin');
          await other.query('set local role service_role');
          const r = (await other.query('select public.chat_request_create($1, $2) as r', [S, R])).rows[0].r;
          await other.query('commit');
          settled = true;
          return r;
        })();
        await new Promise((r) => setTimeout(r, 300));
        expect(settled).toBe(false); // ketahan kunci pasangan
        await db.query('commit');
        expect(await second).toEqual({ status: 'accepted', id: first.id, autoAccepted: true });
      } finally {
        await db.query('rollback').catch(() => {});
        await other.end();
      }
    });

    it('jumlah online per ruang dihitung di SQL (sesi kedaluwarsa nggak ikut)', async () => {
      await db.query('delete from public.lobby_sessions');
      for (const id of [P, Q, R]) expect(await rpc('public.lobby_join($1, $2, null, 120)', [id, 'main'])).toMatchObject({ status: 'ok' });
      await db.query("update public.lobby_sessions set expires_at = now() - interval '1 minute' where user_id = $1", [R]);
      const rows = await as(db, 'service_role', null, async (q) => (await q('select room_id, online from public.lobby_room_online()')).rows);
      expect(rows).toEqual([{ room_id: 'main', online: 2 }]);
    });
  });
});
