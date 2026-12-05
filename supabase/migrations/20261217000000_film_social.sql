-- Film Saya + "Juga nonton" (5 Des, permintaan owner): lihat siapa lagi yang nonton film yang sama, TANPA harus blend dulu.
--
-- Privasi (CLAUDE.md: data satu pihak nggak tampil ke pihak lain sebelum blend disetujui). Yang muncul di sini cuma orang
-- yang SENDIRI milih Rak Film "Semua orang" (privacy.shelf = 'public'), udah dikonfirmasi 18+, dan username-nya
-- terverifikasi. Syaratnya sama persis dengan top 4 di profil publik (lib/profile/public.server.ts). Default Rak Film =
-- 'private', jadi nggak ada yang ikut tanpa milih sendiri.
--
-- Yang keluar cuma identitas publik (username, warna selera, loadout, sama dengan profil publik) + jumlah film yang sama.
-- Rating, like, tanggal nonton, dan jumlah nonton ulang orang lain nggak pernah keluar.
--
-- Penonton di bawah 18 (atau umur belum dikonfirmasi) dapat hasil kosong: nggak ada saran orang asing buat anak.
-- Yang saling blokir (dua arah) disaring. Cuma service role (server) yang boleh manggil; client nggak.

-- Siapa aja (selain penonton) yang nonton satu film. `total` = jumlah semua yang lolos syarat (sebelum limit).
create or replace function public.film_also_watched(p_viewer uuid, p_tmdb_id integer, p_limit integer default 12)
returns table (user_id uuid, username text, signature_color text, loadout jsonb, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.signature_color, p.loadout, count(*) over ()
  from public.watches w
  join public.profiles p on p.id = w.user_id
  where w.tmdb_id = p_tmdb_id
    and w.user_id <> p_viewer
    and p.verified
    and p.username is not null
    and p.is_adult
    and p.privacy ->> 'shelf' = 'public'
    and exists (select 1 from public.profiles v where v.id = p_viewer and v.is_adult)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_viewer and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = p_viewer)
    )
  order by lower(p.username), p.id
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

-- Orang yang paling banyak nonton film yang sama dengan penonton (buat Beranda). `films` = contoh film yang sama
-- (urut rating penonton sendiri, tertinggi dulu; maks 6, server yang nyaring yang ada posternya).
create or replace function public.film_taste_neighbors(p_viewer uuid, p_limit integer default 6)
returns table (user_id uuid, username text, signature_color text, loadout jsonb, shared bigint, films integer[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.username,
    p.signature_color,
    p.loadout,
    count(*),
    (array_agg(mine.tmdb_id order by mine.rating desc nulls last, mine.tmdb_id))[1:6]
  from public.watches mine
  join public.watches theirs on theirs.tmdb_id = mine.tmdb_id and theirs.user_id <> mine.user_id
  join public.profiles p on p.id = theirs.user_id
  where mine.user_id = p_viewer
    and p.verified
    and p.username is not null
    and p.is_adult
    and p.privacy ->> 'shelf' = 'public'
    and exists (select 1 from public.profiles v where v.id = p_viewer and v.is_adult)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_viewer and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = p_viewer)
    )
  group by p.id
  order by count(*) desc, lower(p.username), p.id
  limit least(greatest(coalesce(p_limit, 6), 1), 24);
$$;

revoke execute on function public.film_also_watched(uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.film_taste_neighbors(uuid, integer) from public, anon, authenticated;
grant execute on function public.film_also_watched(uuid, integer, integer) to service_role;
grant execute on function public.film_taste_neighbors(uuid, integer) to service_role;
