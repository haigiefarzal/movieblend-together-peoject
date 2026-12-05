-- A7 · Lobi Realtime (Supabase Realtime Authorization, channel private).
-- Wajib di dashboard: Realtime → Settings → matiin "Allow public access" (cuma channel private), lihat docs/launch.md.
-- Kebijakan dicek pas client join channel (dan pas token di-refresh), bukan tiap pesan.
--
-- Topic:
--   lobby:<room>:<n>      presence + broadcast posisi dari client. Baca & kirim: cuma yang punya sesi aktif di topic itu.
--   lobby:<room>:<n>:sys  event dari server (emote, info). Client cuma baca; yang nulis cuma server (service role).
--   user:<uid>            kotak masuk pribadi (permintaan chat, pesan baru, undangan Blend). Cuma pemilik yang baca;
--                         yang nulis cuma server.
-- Isi payload dari client nggak dipercaya: B7 cuma baca x, y, facing (lihat kontrak Lobi di docs/PROGRESS.md).

create policy "lobby: terima di instance sendiri" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.lobby_sessions s
      where s.user_id = (select auth.uid())
        and s.expires_at > now()
        and (
          s.topic = (select realtime.topic())
          or (s.topic || ':sys' = (select realtime.topic()) and realtime.messages.extension = 'broadcast')
        )
    )
  );

create policy "lobby: kirim ke instance sendiri" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.lobby_sessions s
      where s.user_id = (select auth.uid())
        and s.expires_at > now()
        and s.topic = (select realtime.topic())
    )
  );

create policy "inbox: cuma pemiliknya yang terima" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'user:' || (select auth.uid())::text
  );
