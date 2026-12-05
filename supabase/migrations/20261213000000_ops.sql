-- Hari 12–14: monitoring, analitik produk, retensi data. Semua cuma bisa dibaca/ditulis server (service role).
-- Tanpa data pribadi: nggak ada IP, email, judul film, atau URL mentah (token undangan ada di URL).

-- Log error & peringatan dari server (lib/ops/log.server.ts, instrumentation.ts). Disimpan 30 hari.
create table public.ops_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  level text not null check (level in ('error', 'warn')),
  source text not null check (char_length(source) between 1 and 100),
  status integer check (status between 100 and 599),
  code text check (char_length(code) <= 100),
  message text check (char_length(message) <= 500),
  digest text check (char_length(digest) <= 100)
);

create index ops_events_at_idx on public.ops_events (at desc);
alter table public.ops_events enable row level security;
revoke all on public.ops_events from anon, authenticated;

-- Event produk buat funnel (daftar -> import -> undangan -> setuju -> share). user_id dilepas pas akun dihapus.
create table public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  name text not null check (name ~ '^[a-z][a-z_]{2,39}$'),
  user_id uuid references public.profiles (id) on delete set null,
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 1024)
);

create index events_name_at_idx on public.events (name, at desc);
create index events_user_idx on public.events (user_id);
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;

-- Daftar baru dicatat langsung dari database (jalan buat login email & Google).
create or replace function public.track_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.events (name, user_id) values ('signup', new.id);
  return new;
end;
$$;

revoke execute on function public.track_signup() from public, anon, authenticated;

create trigger profiles_track_signup
after insert on public.profiles
for each row execute function public.track_signup();

-- Funnel harian (dibaca lewat service role / SQL editor).
create view public.ops_daily with (security_invoker = true) as
select date_trunc('day', at) as day, name, count(*) as total, count(distinct user_id) as users
from public.events
group by 1, 2;

revoke all on public.ops_daily from anon, authenticated;

/** Ringkasan buat alert (/api/ops/summary): error per sumber, rate limit kepicu, event, sejak p_minutes lalu. */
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
      ) d), '{}'::jsonb)
  )
$$;

revoke execute on function public.ops_summary(integer) from public, anon, authenticated;
grant execute on function public.ops_summary(integer) to service_role;

/** Retensi (cron harian /api/cron/cleanup). Balikin jumlah baris yang dihapus per tabel. */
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
  return jsonb_build_object('rateLimits', v_rate, 'claims', v_claims, 'invites', v_invites, 'opsEvents', v_ops, 'events', v_events);
end;
$$;

revoke execute on function public.cleanup_expired() from public, anon, authenticated;
grant execute on function public.cleanup_expired() to service_role;
