-- A7 · Lobi: perbaikan dari review PR #5 (Orang B tiruan/haigie, 5 Des). Belum pernah jalan di produksi; ikut H-2 Lobi beta.
--
-- 1. Tolakan chat nggak bisa direset lewat blokir + buka blokir. Dulu: A minta, B nolak, A blokir B lalu buka blokir
--    -> baris jadi 'blocked' lalu dihapus -> A bisa minta lagi (B dapet permintaan baru tiap kali).
--    Sekarang status sebelum blokir disimpan di `status_before_block`; buka blokir ngembaliin 'declined'.
-- 2. Permintaan chat dua arah barengan: kunci per pasangan (advisory lock), jadi yang kedua auto-accept, bukan 503.
-- 3. Jumlah online per ruang dihitung di SQL (`lobby_room_online`). Dulu semua baris sesi diambil lalu dihitung di JS,
--    padahal PostgREST cuma balikin maks 1000 baris -> angka salah setelah 1000 orang online.
--
-- Fungsi di bawah = salinan versi 20261215000001_lobby.sql dengan perubahan yang ditandai komentar.

alter table public.chat_requests
  add column status_before_block text check (status_before_block is null or status_before_block in ('pending', 'accepted', 'declined'));

comment on column public.chat_requests.status_before_block is
  'Status sebelum diblokir (cuma terisi selama status = blocked). Buka blokir: declined dikembaliin, sisanya baris dihapus.';

-- ---------------------------------------------------------------------------
-- 1. Blokir / buka blokir
-- ---------------------------------------------------------------------------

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
  -- Status sebelum diblokir disimpan (blokir kedua dari pihak satunya nggak nimpa), biar buka blokir bisa ngembaliin
  -- 'declined': tolakan tetap berlaku, nggak bisa direset lewat blokir + buka blokir.
  update public.chat_requests
  set status_before_block = case when status = 'blocked' then status_before_block else status end,
      status = 'blocked',
      responded_at = coalesce(responded_at, now())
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
 * Buka blokir. Kalau nggak ada blokir lagi dari dua arah: obrolan yang dulu ditolak balik jadi 'declined', sisanya
 * (pending / accepted sebelum blokir) dihapus, mulai dari nol.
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
    -- Pernah ditolak sebelum diblokir: tolakannya balik (yang minta tetap nggak bisa minta lagi sampai dibersihin
    -- 30 hari setelah ditolak). Selain itu obrolan mulai dari nol kayak sebelumnya.
    update public.chat_requests
    set status = 'declined', status_before_block = null
    where status = 'blocked' and status_before_block = 'declined'
      and least(from_id, to_id) = least(p_blocker, p_blocked) and greatest(from_id, to_id) = greatest(p_blocker, p_blocked);
    delete from public.chat_requests
    where status = 'blocked'
      and least(from_id, to_id) = least(p_blocker, p_blocked) and greatest(from_id, to_id) = greatest(p_blocker, p_blocked);
  end if;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Minta chat (kunci per pasangan)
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

  -- Kunci per pasangan: A->B dan B->A barengan pas belum ada baris = `for update` di bawah nggak ngunci apa-apa,
  -- yang kedua dulu kena unique violation (503). Sekarang yang kedua nunggu, lalu ketemu baris pending -> auto-accept.
  perform pg_advisory_xact_lock(hashtextextended('chat:' || least(p_from, p_to)::text || ':' || greatest(p_from, p_to)::text, 0));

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

-- ---------------------------------------------------------------------------
-- 3. Jumlah online per ruang
-- ---------------------------------------------------------------------------

create or replace function public.lobby_room_online()
returns table (room_id text, online integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.room_id, count(*)::integer
  from public.lobby_sessions s
  where s.expires_at > now()
  group by s.room_id;
$$;

-- Grant fungsi yang didefinisi ulang tetap (create or replace nggak ngubah grant). Fungsi baru: service role aja.
revoke execute on function public.lobby_room_online() from public, anon, authenticated;
grant execute on function public.lobby_room_online() to service_role;
