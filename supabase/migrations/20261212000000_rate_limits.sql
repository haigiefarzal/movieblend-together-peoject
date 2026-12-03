-- Hari 12–13: rate limit (checklist keamanan). Jendela tetap per (kunci, awal jendela), dihitung atomik di Postgres
-- biar semua instance server berbagi hitungan yang sama. Kunci = "<aturan>:<HMAC subjek>" (IP mentah nggak disimpan).
-- Cuma server (service role) yang boleh nyentuh; client ditolak total.

create table public.rate_limits (
  key text not null check (char_length(key) between 1 and 200),
  window_start timestamptz not null,
  count integer not null default 1 check (count > 0),
  max integer not null check (max > 0),
  primary key (key, window_start)
);

create index rate_limits_window_idx on public.rate_limits (window_start);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 7 * 86400 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  v_start := to_timestamp(floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as r (key, window_start, count, max)
  values (p_key, v_start, 1, p_limit)
  on conflict (key, window_start) do update set count = r.count + 1, max = excluded.max
  returning r.count into v_count;

  return query select v_count <= p_limit, greatest(p_limit - v_count, 0), v_start + make_interval(secs => p_window_seconds);
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
