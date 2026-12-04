-- A7 · Konfirmasi umur (wajib sebelum Lobi beta).
-- Cuma tahun lahir yang disimpan (data minimal). Diisi sekali lewat server (POST /api/me/age), client nggak bisa nulis.
-- is_adult dihitung konservatif: anggap ulang tahunnya di akhir tahun (tahun ini − tahun lahir − 1 >= 18),
-- jadi nggak ada anak di bawah 18 yang kebaca dewasa. Cron harian (cleanup_expired) naikin is_adult pas waktunya.
-- Di bawah 13 tahun (tahun ini − tahun lahir − 1 < 13): tahun lahir NGGAK disimpan, cuma dicatat "udah dijawab" biar
-- nggak bisa dicoba ulang. Akun tetap bisa Blend, Lobi tertutup.

alter table public.profiles
  add column birth_year smallint check (birth_year between 1900 and 2100),
  add column age_confirmed_at timestamptz,
  add constraint profiles_birth_year_needs_confirmation check (birth_year is null or age_confirmed_at is not null);

-- Kolom baru nggak ikut grant update client (grant di init per kolom), tapi dipertegas.
revoke update (birth_year, age_confirmed_at) on public.profiles from authenticated;

/** Umur minimum yang pasti (ulang tahun dianggap belum lewat). */
create or replace function public.min_age(p_birth_year integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select extract(year from now())::integer - p_birth_year - 1
$$;

/**
 * Isi tahun lahir sekali. Balik { status: 'ok' | 'already_set' | 'too_young', isAdult }.
 * 'too_young' = di bawah 13: tahun lahir nggak disimpan, age_confirmed_at diisi (kunci).
 */
create or replace function public.set_birth_year(p_user uuid, p_year integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_confirmed timestamptz;
  v_adult boolean;
begin
  if p_year is null or p_year < 1900 or p_year > extract(year from now())::integer then
    raise exception 'invalid birth year' using errcode = '22023';
  end if;

  select age_confirmed_at into v_confirmed from public.profiles where id = p_user for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if v_confirmed is not null then
    return jsonb_build_object('status', 'already_set');
  end if;

  if public.min_age(p_year) < 13 then
    update public.profiles set age_confirmed_at = now(), is_adult = false where id = p_user;
    return jsonb_build_object('status', 'too_young', 'isAdult', false);
  end if;

  v_adult := public.min_age(p_year) >= 18;
  update public.profiles
  set birth_year = p_year, age_confirmed_at = now(), is_adult = v_adult
  where id = p_user;
  return jsonb_build_object('status', 'ok', 'isAdult', v_adult);
end;
$$;

revoke execute on function public.set_birth_year(uuid, integer) from public, anon, authenticated;
grant execute on function public.set_birth_year(uuid, integer) to service_role;

/** Yang udah genap 18 (versi konservatif) dinaikin jadi dewasa. Dipanggil cleanup_expired() tiap hari. */
create or replace function public.refresh_adults()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.profiles
  set is_adult = true
  where not is_adult and birth_year is not null and public.min_age(birth_year) >= 18;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.refresh_adults() from public, anon, authenticated;
grant execute on function public.refresh_adults() to service_role;
