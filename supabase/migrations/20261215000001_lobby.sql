-- A7 · Lobi (fitur sampingan). Semua route di belakang LOBBY_ENABLED=false sampai B7 siap.
-- Prinsip: RLS default tolak. Client cuma boleh BACA baris miliknya sendiri; semua tulis lewat API (zod, rate limit,
-- Turnstile) yang manggil fungsi di bawah pakai service role. Aturan umur, blokir, dan mute dicek DI DATABASE
-- (dalam satu transaksi), bukan cuma di kode, biar nggak ada celah balapan.
--
-- Aturan (CLAUDE.md + docs/PROGRESS.md › Kontrak Lobi):
--   * Masuk ruang: umur udah dikonfirmasi (13+) + username Letterboxd terverifikasi.
--   * Di bawah 18: emote + Ajak Blend + blokir + lapor aja. Nggak bisa follow, nggak bisa chat, kartunya nggak bisa
--     dibuka orang asing (privacy.showInLobby dipaksa false oleh trigger profiles_enforce_minor_privacy).
--   * Chat 1-on-1 cuma setelah permintaan diterima. privacy.chat penerima nentuin siapa yang boleh minta.
--   * Blokir: dua arah nggak bisa follow, minta chat, chat, atau satu instance.
--   * Auto-mute: 3 pelapor berbeda dalam 24 jam -> 24 jam; kena lagi dalam 30 hari -> 7 hari.

-- ---------------------------------------------------------------------------
-- 1. Ruang & sesi
-- ---------------------------------------------------------------------------

create table public.lobby_rooms (
  id text primary key check (id ~ '^[a-z0-9-]{1,32}$'),
  kind text not null check (kind in ('main', 'trailer', 'genre', 'duo')),
  genre_id integer check (genre_id is null or genre_id > 0), -- TMDB genre id, cuma buat kind = 'genre'
  capacity integer not null default 30 check (capacity between 2 and 50),
  sort integer not null default 0,
  active boolean not null default true,
  check ((kind = 'genre') = (genre_id is not null))
);

-- Ruang 'duo' (berdua aja) nyusul di v1.1.
insert into public.lobby_rooms (id, kind, genre_id, capacity, sort) values
  ('main', 'main', null, 30, 0),
  ('trailer', 'trailer', null, 30, 1),
  ('horror', 'genre', 27, 30, 2),
  ('animation', 'genre', 16, 30, 3);

alter table public.lobby_rooms enable row level security;
revoke all on public.lobby_rooms from anon, authenticated;

/** Satu user = satu sesi (satu ruang). Kedaluwarsa 2 menit kalau nggak di-heartbeat. */
create table public.lobby_sessions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  room_id text not null references public.lobby_rooms (id) on delete cascade,
  instance integer not null check (instance between 1 and 1000),
  topic text not null check (topic ~ '^lobby:[a-z0-9-]{1,32}:[0-9]{1,4}$'),
  persona text check (persona ~ '^[A-Za-z0-9]{1,32}$'), -- persona dihitung sekali pas masuk (kartu & perkiraan cocok)
  joined_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index lobby_sessions_room_idx on public.lobby_sessions (room_id, instance);
create index lobby_sessions_topic_idx on public.lobby_sessions (topic);

alter table public.lobby_sessions enable row level security;
revoke all on public.lobby_sessions from anon, authenticated;
-- Dibaca kebijakan Realtime (realtime.messages) sebagai user itu sendiri, jadi butuh select baris sendiri.
grant select on public.lobby_sessions to authenticated;
create policy "lobby_sessions: baca punya sendiri" on public.lobby_sessions
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 2. Sosial: follow, blokir, permintaan chat, pesan, laporan, mute
-- ---------------------------------------------------------------------------

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select on public.follows to authenticated;
create policy "follows: baca yang nyangkut diri sendiri" on public.follows
  for select to authenticated using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select on public.blocks to authenticated;
-- Yang diblokir nggak boleh tahu dia diblokir.
create policy "blocks: baca blokiran sendiri" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

/** Satu baris per pasangan (urutan bebas). Status 'blocked' = disembunyiin dari dua-duanya. */
create table public.chat_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'blocked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  last_message_at timestamptz,
  check (from_id <> to_id)
);
create unique index chat_requests_pair_key on public.chat_requests (least(from_id, to_id), greatest(from_id, to_id));
create index chat_requests_to_idx on public.chat_requests (to_id, status);
create index chat_requests_from_idx on public.chat_requests (from_id, status);

alter table public.chat_requests enable row level security;
revoke all on public.chat_requests from anon, authenticated;
grant select on public.chat_requests to authenticated;
create policy "chat_requests: baca punya sendiri" on public.chat_requests
  for select to authenticated
  using ((from_id = (select auth.uid()) or to_id = (select auth.uid())) and status <> 'blocked');

create table public.chat_messages (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.chat_requests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  flagged boolean not null default false, -- kena filter kata (isinya udah disamarkan sebelum disimpan)
  created_at timestamptz not null default now()
);
create index chat_messages_request_idx on public.chat_messages (request_id, id);
create index chat_messages_created_idx on public.chat_messages (created_at);

alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to authenticated;
create policy "chat_messages: baca obrolan sendiri yang aktif" on public.chat_messages
  for select to authenticated
  using (exists (
    select 1 from public.chat_requests r
    where r.id = request_id and r.status = 'accepted'
      and (r.from_id = (select auth.uid()) or r.to_id = (select auth.uid()))
  ));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  context text not null check (context in ('lobby', 'chat', 'profile')),
  reason text not null check (reason in ('spam', 'harassment', 'hate', 'sexual', 'minor_safety', 'impersonation', 'other')),
  message_id bigint references public.chat_messages (id) on delete set null,
  -- Salinan pesan yang dilaporin (buat moderasi; pesan aslinya kehapus 90 hari).
  message_snapshot text check (char_length(message_snapshot) <= 500),
  note text check (char_length(note) <= 500),
  -- Pelapor pernah kontak sama target (satu instance / obrolan / pesan) waktu lapor: cuma ini yang dihitung auto-mute,
  -- biar akun yang nggak pernah ketemu target nggak bisa keroyokan nge-mute.
  contact boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check (reporter_id <> target_id),
  check ((status = 'closed') = (closed_at is not null))
);
create index reports_target_idx on public.reports (target_id, created_at);
create index reports_open_idx on public.reports (created_at) where status = 'open';

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
create policy "reports: baca laporan sendiri" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()));

create table public.lobby_mutes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  muted_until timestamptz not null,
  strikes integer not null default 1 check (strikes >= 1),
  last_strike_at timestamptz not null default now()
);

alter table public.lobby_mutes enable row level security;
revoke all on public.lobby_mutes from anon, authenticated;
grant select on public.lobby_mutes to authenticated;
create policy "lobby_mutes: baca punya sendiri" on public.lobby_mutes
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Fungsi bantu (internal)
-- ---------------------------------------------------------------------------

create or replace function public.is_blocked_pair(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
  )
$$;

create or replace function public.is_muted(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.lobby_mutes where user_id = p_user and muted_until > now())
$$;

create or replace function public.is_mutual(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.follows where follower_id = p_a and followee_id = p_b)
     and exists (select 1 from public.follows where follower_id = p_b and followee_id = p_a)
$$;

revoke execute on function public.is_blocked_pair(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_muted(uuid) from public, anon, authenticated;
revoke execute on function public.is_mutual(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_blocked_pair(uuid, uuid) to service_role;
grant execute on function public.is_muted(uuid) to service_role;
grant execute on function public.is_mutual(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Masuk ruang (pilih instance)
-- ---------------------------------------------------------------------------

/**
 * Masuk / pindah ruang. Pilih instance yang paling rame tapi belum penuh dan nggak ada pasangan yang saling blokir;
 * kalau nggak ada, buka instance baru. Dikunci per ruang biar dua orang yang masuk barengan nggak bikin instance > kapasitas.
 * Balik { status: 'ok', roomId, instance, topic, expiresAt } atau { status: 'age_required' | 'lobby_closed' |
 * 'needs_verification' | 'room_not_found' | 'room_full' }.
 */
create or replace function public.lobby_join(p_user uuid, p_room text, p_persona text, p_ttl_seconds integer default 120)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile record;
  v_capacity integer;
  v_instance integer;
  v_topic text;
  v_expires timestamptz;
begin
  select verified, birth_year, age_confirmed_at into v_profile from public.profiles where id = p_user;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if v_profile.age_confirmed_at is null then
    return jsonb_build_object('status', 'age_required');
  end if;
  if v_profile.birth_year is null then
    return jsonb_build_object('status', 'lobby_closed'); -- di bawah 13
  end if;
  if not v_profile.verified then
    return jsonb_build_object('status', 'needs_verification');
  end if;

  select capacity into v_capacity from public.lobby_rooms where id = p_room and active;
  if not found then
    return jsonb_build_object('status', 'room_not_found');
  end if;

  perform pg_advisory_xact_lock(hashtext('lobby:' || p_room));

  delete from public.lobby_sessions where user_id = p_user or (room_id = p_room and expires_at < now());

  with active as (
    select user_id, instance from public.lobby_sessions where room_id = p_room and expires_at > now()
  ),
  blocked_instances as (
    select distinct a.instance
    from active a
    join public.blocks b
      on (b.blocker_id = p_user and b.blocked_id = a.user_id) or (b.blocker_id = a.user_id and b.blocked_id = p_user)
  )
  select a.instance into v_instance
  from active a
  where a.instance not in (select instance from blocked_instances)
  group by a.instance
  having count(*) < v_capacity
  order by count(*) desc, a.instance
  limit 1;

  if v_instance is null then
    select min(n) into v_instance
    from generate_series(1, 1000) n
    where n not in (select instance from public.lobby_sessions where room_id = p_room and expires_at > now());
  end if;
  if v_instance is null then
    return jsonb_build_object('status', 'room_full');
  end if;

  v_topic := 'lobby:' || p_room || ':' || v_instance;
  v_expires := now() + make_interval(secs => greatest(30, least(p_ttl_seconds, 300)));
  insert into public.lobby_sessions (user_id, room_id, instance, topic, persona, expires_at)
  values (p_user, p_room, v_instance, v_topic, p_persona, v_expires);

  return jsonb_build_object('status', 'ok', 'roomId', p_room, 'instance', v_instance, 'topic', v_topic, 'expiresAt', v_expires);
end;
$$;

revoke execute on function public.lobby_join(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.lobby_join(uuid, text, text, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Follow & blokir
-- ---------------------------------------------------------------------------

/**
 * Follow: dua-duanya terverifikasi + 18+, nggak saling blokir. Balik { status: 'ok', follow } / alasan gagal.
 * Target di bawah 18 dibalikin 'not_found' (sama kayak nggak ada), biar orang dewasa nggak bisa nebak siapa yang anak.
 */
create or replace function public.social_follow(p_follower uuid, p_followee uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_follower = p_followee then
    return jsonb_build_object('status', 'invalid_target');
  end if;
  if not exists (select 1 from public.profiles where id = p_follower and verified) then
    return jsonb_build_object('status', 'needs_verification');
  end if;
  if not (select is_adult from public.profiles where id = p_follower) then
    return jsonb_build_object('status', 'adults_only');
  end if;
  if public.is_blocked_pair(p_follower, p_followee)
     or not exists (select 1 from public.profiles where id = p_followee and verified and is_adult) then
    return jsonb_build_object('status', 'not_found');
  end if;
  insert into public.follows (follower_id, followee_id) values (p_follower, p_followee) on conflict do nothing;
  return jsonb_build_object(
    'status', 'ok',
    'follow', case when public.is_mutual(p_follower, p_followee) then 'mutual' else 'following' end
  );
end;
$$;

/**
 * Blokir: follow dua arah dihapus, obrolan jadi 'blocked' (hilang buat dua-duanya), sesi yang ngeblokir dihapus kalau
 * satu instance (client masuk lagi -> otomatis dapat instance lain). Balik { status: 'ok', rejoin }.
 */
create or replace function public.social_block(p_blocker uuid, p_blocked uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rejoin boolean := false;
begin
  if p_blocker = p_blocked then
    return jsonb_build_object('status', 'invalid_target');
  end if;
  if not exists (select 1 from public.profiles where id = p_blocked) then
    return jsonb_build_object('status', 'not_found');
  end if;
  -- Kunci ruang yang sama dengan lobby_join (urut biar nggak deadlock), biar blokir + masuk ruang barengan
  -- nggak naruh dua orang ini di satu instance.
  perform pg_advisory_xact_lock(hashtext('lobby:' || r.room_id))
  from (select distinct room_id from public.lobby_sessions where user_id in (p_blocker, p_blocked) order by room_id) r;
  insert into public.blocks (blocker_id, blocked_id) values (p_blocker, p_blocked) on conflict do nothing;
  delete from public.follows
  where (follower_id = p_blocker and followee_id = p_blocked) or (follower_id = p_blocked and followee_id = p_blocker);
  update public.chat_requests set status = 'blocked', responded_at = coalesce(responded_at, now())
  where least(from_id, to_id) = least(p_blocker, p_blocked) and greatest(from_id, to_id) = greatest(p_blocker, p_blocked);
  if exists (
    select 1 from public.lobby_sessions a join public.lobby_sessions b on a.topic = b.topic
    where a.user_id = p_blocker and b.user_id = p_blocked and a.expires_at > now() and b.expires_at > now()
  ) then
    delete from public.lobby_sessions where user_id = p_blocker;
    v_rejoin := true;
  end if;
  return jsonb_build_object('status', 'ok', 'rejoin', v_rejoin);
end;
$$;

/**
 * Buka blokir. Obrolan yang ke-'blocked' gara-gara blokir ini dihapus (mulai dari nol), kecuali pihak satunya
 * juga ngeblokir.
 */
create or replace function public.social_unblock(p_blocker uuid, p_blocked uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.blocks where blocker_id = p_blocker and blocked_id = p_blocked;
  if not public.is_blocked_pair(p_blocker, p_blocked) then
    delete from public.chat_requests
    where status = 'blocked'
      and least(from_id, to_id) = least(p_blocker, p_blocked) and greatest(from_id, to_id) = greatest(p_blocker, p_blocked);
  end if;
  return jsonb_build_object('status', 'ok');
end;
$$;

revoke execute on function public.social_follow(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.social_block(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.social_unblock(uuid, uuid) from public, anon, authenticated;
grant execute on function public.social_follow(uuid, uuid) to service_role;
grant execute on function public.social_block(uuid, uuid) to service_role;
grant execute on function public.social_unblock(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Chat
-- ---------------------------------------------------------------------------

/**
 * Minta chat. Balik { status, id? }:
 *   'pending' (baru / udah pernah minta), 'accepted' (pihak sana udah minta duluan -> langsung diterima, atau udah aktif),
 *   'not_found' (diblokir / nggak ada / penerima di bawah 18), 'needs_verification' (peminta belum terverifikasi),
 *   'adults_only' (peminta di bawah 18), 'chat_closed' (privacy.chat penerima / pernah ditolak),
 *   'muted', 'too_many_requests' (maks 20 permintaan yang belum dijawab), 'invalid_target'.
 */
create or replace function public.chat_request_create(p_from uuid, p_to uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_to record;
  v_existing record;
  v_has_existing boolean;
  v_id uuid;
begin
  if p_from = p_to then
    return jsonb_build_object('status', 'invalid_target');
  end if;
  if not exists (select 1 from public.profiles where id = p_from and verified) then
    return jsonb_build_object('status', 'needs_verification');
  end if;
  if not (select is_adult from public.profiles where id = p_from) then
    return jsonb_build_object('status', 'adults_only');
  end if;
  select is_adult, verified, privacy into v_to from public.profiles where id = p_to;
  -- Penerima di bawah 18 = 'not_found' (bukan 'adults_only'), biar nggak bisa dipakai nebak umur orang.
  if not found or not v_to.verified or not v_to.is_adult or public.is_blocked_pair(p_from, p_to) then
    return jsonb_build_object('status', 'not_found');
  end if;
  if public.is_muted(p_from) then
    return jsonb_build_object('status', 'muted');
  end if;

  select * into v_existing from public.chat_requests
  where least(from_id, to_id) = least(p_from, p_to) and greatest(from_id, to_id) = greatest(p_from, p_to)
  for update;
  v_has_existing := found;

  if v_has_existing then
    if v_existing.status = 'blocked' then
      return jsonb_build_object('status', 'not_found');
    elsif v_existing.status = 'accepted' then
      return jsonb_build_object('status', 'accepted', 'id', v_existing.id);
    elsif v_existing.status = 'pending' and v_existing.from_id = p_from then
      return jsonb_build_object('status', 'pending', 'id', v_existing.id);
    elsif v_existing.status = 'pending' then
      -- Dua-duanya pengen ngobrol: langsung diterima.
      update public.chat_requests set status = 'accepted', responded_at = now() where id = v_existing.id;
      return jsonb_build_object('status', 'accepted', 'id', v_existing.id, 'autoAccepted', true);
    elsif v_existing.from_id = p_from then
      -- Pernah ditolak: nggak bisa minta lagi sampai baris ini dibersihin (30 hari).
      return jsonb_build_object('status', 'chat_closed');
    end if;
  end if;

  -- privacy.chat penerima: 'nobody' tutup, 'mutuals' cuma yang saling follow, 'requests' semua orang 18+.
  if coalesce(v_to.privacy ->> 'chat', 'nobody') = 'nobody'
     or (v_to.privacy ->> 'chat' = 'mutuals' and not public.is_mutual(p_from, p_to)) then
    return jsonb_build_object('status', 'chat_closed');
  end if;
  if (select count(*) from public.chat_requests where from_id = p_from and status = 'pending') >= 20 then
    return jsonb_build_object('status', 'too_many_requests');
  end if;

  if v_has_existing then
    -- Yang dulu nolak sekarang yang minta: baris dibalik jadi permintaan baru.
    update public.chat_requests
    set from_id = p_from, to_id = p_to, status = 'pending', created_at = now(), responded_at = null
    where id = v_existing.id
    returning id into v_id;
  else
    insert into public.chat_requests (from_id, to_id) values (p_from, p_to) returning id into v_id;
  end if;
  return jsonb_build_object('status', 'pending', 'id', v_id, 'created', true);
end;
$$;

/** Jawab permintaan (cuma penerima, cuma yang masih pending). Balik { status: 'accepted' | 'declined', fromId } / { status: 'not_found' }. */
create or replace function public.chat_request_respond(p_user uuid, p_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from uuid;
begin
  update public.chat_requests
  set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
  where id = p_id and to_id = p_user and status = 'pending'
  returning from_id into v_from;
  if v_from is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  return jsonb_build_object('status', case when p_accept then 'accepted' else 'declined' end, 'fromId', v_from);
end;
$$;

/**
 * Kirim pesan (isi udah disaring di server). Balik { status: 'ok', id, createdAt, toId } /
 * { status: 'not_found' | 'muted' }.
 */
create or replace function public.chat_send(p_user uuid, p_request uuid, p_body text, p_flagged boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req record;
  v_msg record;
begin
  select * into v_req from public.chat_requests
  where id = p_request and status = 'accepted' and (from_id = p_user or to_id = p_user)
  for no key update; -- bukan `for share`: baris ini di-update di bawah, dua kiriman barengan bakal deadlock
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if public.is_muted(p_user) then
    return jsonb_build_object('status', 'muted');
  end if;
  insert into public.chat_messages (request_id, sender_id, body, flagged)
  values (p_request, p_user, p_body, coalesce(p_flagged, false))
  returning id, created_at into v_msg;
  update public.chat_requests set last_message_at = v_msg.created_at where id = p_request;
  return jsonb_build_object(
    'status', 'ok', 'id', v_msg.id, 'createdAt', v_msg.created_at,
    'toId', case when v_req.from_id = p_user then v_req.to_id else v_req.from_id end
  );
end;
$$;

revoke execute on function public.chat_request_create(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.chat_request_respond(uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.chat_send(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.chat_request_create(uuid, uuid) to service_role;
grant execute on function public.chat_request_respond(uuid, uuid, boolean) to service_role;
grant execute on function public.chat_send(uuid, uuid, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- 7. Lapor + auto-mute
-- ---------------------------------------------------------------------------

/**
 * Lapor. Kalau ada message_id, pesan itu wajib dari target di obrolan pelapor (disalin buat moderasi).
 * Auto-mute: >= 3 pelapor berbeda yang pernah kontak sama target (satu instance aktif / ada obrolan / lapor pesan)
 * dalam 24 jam (dihitung dari mute terakhir) -> mute 24 jam; strike lagi dalam 30 hari -> 7 hari.
 * Balik { status: 'ok', id, muted } / { status: 'not_found' | 'invalid_target' }.
 */
create or replace function public.report_create(
  p_reporter uuid, p_target uuid, p_context text, p_reason text, p_message_id bigint, p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_snapshot text;
  v_id uuid;
  v_mute record;
  v_since timestamptz;
  v_reporters integer;
  v_contact boolean;
  v_muted boolean := false;
begin
  if p_reporter = p_target then
    return jsonb_build_object('status', 'invalid_target');
  end if;
  if not exists (select 1 from public.profiles where id = p_target) then
    return jsonb_build_object('status', 'not_found');
  end if;

  if p_message_id is not null then
    select m.body into v_snapshot
    from public.chat_messages m
    join public.chat_requests r on r.id = m.request_id
    where m.id = p_message_id and m.sender_id = p_target
      and (r.from_id = p_reporter or r.to_id = p_reporter);
    if not found then
      return jsonb_build_object('status', 'not_found');
    end if;
  end if;

  v_contact := p_message_id is not null
    or exists (
      select 1 from public.chat_requests
      where least(from_id, to_id) = least(p_reporter, p_target) and greatest(from_id, to_id) = greatest(p_reporter, p_target)
    )
    or exists (
      select 1 from public.lobby_sessions a join public.lobby_sessions b on a.topic = b.topic
      where a.user_id = p_reporter and b.user_id = p_target and a.expires_at > now() and b.expires_at > now()
    );

  insert into public.reports (reporter_id, target_id, context, reason, message_id, message_snapshot, note, contact)
  values (p_reporter, p_target, p_context, p_reason, p_message_id, v_snapshot, nullif(p_note, ''), v_contact)
  returning id into v_id;

  -- Satu-satu per target biar dua laporan barengan nggak bikin dua strike.
  perform pg_advisory_xact_lock(hashtext('mute:' || p_target::text));
  select * into v_mute from public.lobby_mutes where user_id = p_target for update;
  if not found or v_mute.muted_until <= now() then
    v_since := greatest(now() - interval '24 hours', coalesce(v_mute.last_strike_at, '-infinity'::timestamptz));
    select count(distinct reporter_id) into v_reporters
    from public.reports where target_id = p_target and created_at > v_since and contact;
    if v_reporters >= 3 then
      if v_mute.user_id is not null and v_mute.last_strike_at > now() - interval '30 days' then
        update public.lobby_mutes
        set muted_until = now() + interval '7 days', strikes = strikes + 1, last_strike_at = now()
        where user_id = p_target;
      else
        insert into public.lobby_mutes (user_id, muted_until, strikes, last_strike_at)
        values (p_target, now() + interval '24 hours', 1, now())
        on conflict (user_id) do update set muted_until = excluded.muted_until, strikes = 1, last_strike_at = excluded.last_strike_at;
      end if;
      v_muted := true;
    end if;
  end if;

  return jsonb_build_object('status', 'ok', 'id', v_id, 'muted', v_muted);
end;
$$;

revoke execute on function public.report_create(uuid, uuid, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.report_create(uuid, uuid, text, text, bigint, text) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Retensi + ringkasan ops (gantiin versi 20261213000000_ops.sql)
-- ---------------------------------------------------------------------------

create or replace function public.cleanup_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rate integer;
  v_claims integer;
  v_invites integer;
  v_ops integer;
  v_events integer;
  v_sessions integer;
  v_messages integer;
  v_requests integer;
  v_reports integer;
  v_mutes integer;
  v_adults integer;
begin
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics v_rate = row_count;
  delete from public.letterboxd_claims where expires_at < now();
  get diagnostics v_claims = row_count;
  -- Undangan yang nggak jadi: 30 hari setelah kedaluwarsa / ditolak. Blend yang udah jadi nggak disentuh.
  delete from public.blends
  where (status = 'pending' and expires_at < now() - interval '30 days')
     or (status = 'declined' and updated_at < now() - interval '30 days');
  get diagnostics v_invites = row_count;
  delete from public.ops_events where at < now() - interval '30 days';
  get diagnostics v_ops = row_count;
  delete from public.events where at < now() - interval '400 days';
  get diagnostics v_events = row_count;

  -- Lobi
  delete from public.lobby_sessions where expires_at < now() - interval '1 day';
  get diagnostics v_sessions = row_count;
  delete from public.chat_messages where created_at < now() - interval '90 days';
  get diagnostics v_messages = row_count;
  -- Permintaan ditolak / nggak dijawab: 30 hari (sekalian jadi jeda sebelum boleh minta lagi).
  delete from public.chat_requests
  where (status = 'declined' and responded_at < now() - interval '30 days')
     or (status = 'pending' and created_at < now() - interval '30 days');
  get diagnostics v_requests = row_count;
  delete from public.reports where status = 'closed' and closed_at < now() - interval '180 days';
  get diagnostics v_reports = row_count;
  delete from public.lobby_mutes where muted_until < now() and last_strike_at < now() - interval '30 days';
  get diagnostics v_mutes = row_count;

  v_adults := public.refresh_adults();

  return jsonb_build_object(
    'rateLimits', v_rate, 'claims', v_claims, 'invites', v_invites, 'opsEvents', v_ops, 'events', v_events,
    'lobbySessions', v_sessions, 'chatMessages', v_messages, 'chatRequests', v_requests, 'reports', v_reports,
    'mutes', v_mutes, 'newAdults', v_adults
  );
end;
$$;

revoke execute on function public.cleanup_expired() from public, anon, authenticated;
grant execute on function public.cleanup_expired() to service_role;

create or replace function public.ops_summary(p_minutes integer default 15)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with since as (select now() - make_interval(mins => greatest(1, least(p_minutes, 10080))) as t)
  select jsonb_build_object(
    'since', (select t from since),
    'errors', coalesce((
      select jsonb_object_agg(source, n) from (
        select source, count(*) as n from public.ops_events, since
        where level = 'error' and at > since.t group by source
      ) s), '{}'::jsonb),
    'errorTotal', (select count(*) from public.ops_events, since where level = 'error' and at > since.t),
    'limited', coalesce((
      select jsonb_object_agg(rule, n) from (
        select split_part(key, ':', 1) as rule, count(*) as n from public.rate_limits, since
        where count > max and window_start > since.t - interval '1 day'
        group by 1
      ) l), '{}'::jsonb),
    'events', coalesce((
      select jsonb_object_agg(name, n) from (
        select name, count(*) as n from public.events, since where at > since.t group by name
      ) e), '{}'::jsonb),
    'events24h', coalesce((
      select jsonb_object_agg(name, n) from (
        select name, count(*) as n from public.events where at > now() - interval '24 hours' group by name
      ) d), '{}'::jsonb),
    'lobby', jsonb_build_object(
      'online', (select count(*) from public.lobby_sessions where expires_at > now()),
      'openReports', (select count(*) from public.reports where status = 'open'),
      'reports24h', (select count(*) from public.reports where created_at > now() - interval '24 hours'),
      'mutedNow', (select count(*) from public.lobby_mutes where muted_until > now())
    )
  )
$$;

revoke execute on function public.ops_summary(integer) from public, anon, authenticated;
grant execute on function public.ops_summary(integer) to service_role;
