-- TRACK foundation: single-owner security model + shared helpers.
--
-- Security model (defence in depth):
--   1. Supabase Auth has public sign-ups disabled (dashboard setting + config).
--   2. The first auth user to exist becomes the app owner (public.app_owner).
--      Any later attempt to create an auth user is rejected by a trigger.
--   3. Every table has RLS: rows are visible/writable only when
--      user_id = auth.uid() AND that user is the app owner.
--   4. The anon role has no table privileges at all.

create schema if not exists private;

-- ---------------------------------------------------------------- owner
create table public.app_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.app_owner enable row level security;

create policy app_owner_read_self on public.app_owner
  for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update/delete policies: ownership changes only via SQL editor / service role.

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_owner o where o.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_owner() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_owner() to authenticated;

-- First auth user becomes the owner; every later user is refused.
create or replace function private.guard_single_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.app_owner) then
    raise exception 'TRACK is a single-user app: registration is disabled'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function private.claim_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.app_owner (user_id) values (new.id)
  on conflict (singleton) do nothing;
  return new;
end;
$$;

create trigger track_guard_single_user
  before insert on auth.users
  for each row execute function private.guard_single_user();

create trigger track_claim_owner
  after insert on auth.users
  for each row execute function private.claim_owner();

-- If the owner account already existed before this migration ran, claim it now.
insert into public.app_owner (user_id)
select id from auth.users order by created_at asc limit 1
on conflict (singleton) do nothing;

-- ---------------------------------------------------------------- helpers
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Applies the standard owner-only RLS policy + updated_at trigger to a table.
create or replace function private.apply_owner_policies(tbl regclass)
returns void
language plpgsql
set search_path = ''
as $$
declare
  name text := (select c.relname from pg_class c where c.oid = tbl);
begin
  execute format('alter table %s enable row level security', tbl);
  execute format(
    'create policy %I on %s for all to authenticated
       using (user_id = (select auth.uid()) and (select private.is_owner()))
       with check (user_id = (select auth.uid()) and (select private.is_owner()))',
    name || '_owner_all', tbl);
  execute format(
    'create trigger set_updated_at before update on %s
       for each row execute function private.set_updated_at()', tbl);
end;
$$;

-- Same, for reference tables that also hold shared rows (user_id is null = built-in).
create or replace function private.apply_reference_policies(tbl regclass)
returns void
language plpgsql
set search_path = ''
as $$
declare
  name text := (select c.relname from pg_class c where c.oid = tbl);
begin
  execute format('alter table %s enable row level security', tbl);
  execute format(
    'create policy %I on %s for select to authenticated
       using ((select private.is_owner()) and (user_id is null or user_id = (select auth.uid())))',
    name || '_read', tbl);
  execute format(
    'create policy %I on %s for all to authenticated
       using (user_id = (select auth.uid()) and (select private.is_owner()))
       with check (user_id = (select auth.uid()) and (select private.is_owner()))',
    name || '_owner_write', tbl);
  execute format(
    'create trigger set_updated_at before update on %s
       for each row execute function private.set_updated_at()', tbl);
end;
$$;
