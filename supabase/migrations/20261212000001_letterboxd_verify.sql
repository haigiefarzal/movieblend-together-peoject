-- Hari 12–13: verifikasi username Letterboxd (wajib sebelum launch; temuan security review A6).
-- Username jadi milik server: cuma diisi setelah user ngebuktiin pegang akun itu (bikin list berjudul kode MB-XXXX,
-- server baca RSS publik-nya). Sebelumnya client bisa ngisi username siapa aja dan ngimpor RSS orang lain.

alter table public.profiles add column verified_at timestamptz;

-- Username lama yang belum pernah dibuktiin dilepas, lalu dikunci: username ada => terverifikasi.
update public.profiles set username = null where not verified and username is not null;
alter table public.profiles add constraint profiles_username_needs_verified check (username is null or verified);

revoke update (username) on public.profiles from authenticated;

-- Klaim yang lagi berjalan (satu per user). Kodenya bukan rahasia buat pemiliknya: dia yang nulis di Letterboxd.
create table public.letterboxd_claims (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{1,30}$'),
  code text not null check (code ~ '^MB-[2-9A-HJKMNP-Z]{4}$'),
  attempts integer not null default 0 check (attempts between 0 and 100),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.letterboxd_claims enable row level security;

create policy "letterboxd_claims: baca punya sendiri"
on public.letterboxd_claims for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.letterboxd_claims from anon, authenticated;
grant select on public.letterboxd_claims to authenticated;

/**
 * Dipanggil server setelah kode ketemu di RSS. Satu transaksi:
 * pemegang lama username itu (kalau ada) dilepas, karena bukti terbaru yang menang; klaim dihapus.
 */
create or replace function public.claim_letterboxd_username(p_user uuid, p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_username !~ '^[A-Za-z0-9_]{1,30}$' then
    raise exception 'invalid_username' using errcode = '22023';
  end if;
  update public.profiles set username = null, verified = false, verified_at = null
  where lower(username) = lower(p_username) and id <> p_user;
  update public.profiles set username = p_username, verified = true, verified_at = now()
  where id = p_user;
  if not found then
    raise exception 'no_profile' using errcode = 'P0002';
  end if;
  delete from public.letterboxd_claims where user_id = p_user;
end;
$$;

revoke execute on function public.claim_letterboxd_username(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_letterboxd_username(uuid, text) to service_role;
