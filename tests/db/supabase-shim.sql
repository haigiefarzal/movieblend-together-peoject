-- Tiruan minimal lingkungan Supabase buat ngetes migration + RLS di Postgres biasa (lokal / CI).
-- BUKAN migration: jangan pernah dijalankan ke project Supabase asli.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
end
$$;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text
);

-- Sama dengan Supabase: user id diambil dari klaim JWT request.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;

-- Storage minimal (cukup buat migration yang bikin bucket).
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

-- Supabase bawaan: role API dapat semua hak di schema public, RLS yang membatasi.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Realtime Authorization minimal (A7 Lobi): kebijakan RLS di realtime.messages + realtime.topic().
-- Di Supabase asli, Realtime ngeset 'realtime.topic' pas client join channel lalu ngecek select/insert ke tabel ini.
create schema realtime;
grant usage on schema realtime to anon, authenticated, service_role;
create table realtime.messages (
  id bigserial primary key,
  topic text not null,
  extension text not null,
  payload jsonb,
  event text,
  private boolean default false,
  inserted_at timestamptz default now()
);
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to authenticated;
grant usage on sequence realtime.messages_id_seq to authenticated;
-- service_role (bypassrls) cuma dipakai tes buat nyiapin baris contoh.
grant all on realtime.messages to service_role;
grant usage on sequence realtime.messages_id_seq to service_role;
create or replace function realtime.topic()
returns text
language sql
stable
as $$
  select nullif(current_setting('realtime.topic', true), '')::text
$$;
grant execute on function realtime.topic() to authenticated;
