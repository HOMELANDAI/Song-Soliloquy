-- Staging schema only. Legacy records must be inventoried and reconciled before cutover.
begin;

create table public.ss_admin_users (
  user_id uuid primary key references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.ss_admin_users enable row level security;
revoke all on public.ss_admin_users from public, anon, authenticated;
grant select, insert, delete on public.ss_admin_users to service_role;

-- Evaluate against Auth's verified identity and trusted membership, never client claims.
create function public.ss_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'is_anonymous', 'true') = 'false'
    and exists (
      select 1
      from public.ss_admin_users as membership
      join auth.users as identity on identity.id = membership.user_id
      where identity.id = auth.uid()
        and identity.email_confirmed_at is not null
        and lower(btrim(identity.email)) = 'homelandai211@gmail.com'
        and identity.is_anonymous is false
    );
$$;
revoke all on function public.ss_is_owner() from public, anon, authenticated;
grant execute on function public.ss_is_owner() to authenticated;

create table public.ss_library_records (
  owner_id uuid not null references auth.users(id) on delete restrict,
  record_key text not null check (record_key <> ''),
  record_kind text not null check (record_kind <> ''),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, record_key)
);
alter table public.ss_library_records enable row level security;
revoke all on public.ss_library_records from public, anon, authenticated;
grant select on public.ss_library_records to authenticated;
grant select, insert, update on public.ss_library_records to service_role;
create policy ss_library_owner_read on public.ss_library_records
  for select to authenticated
  using (owner_id = (select auth.uid()) and (select public.ss_is_owner()));

create table public.ss_hall_inductions (
  id uuid primary key default gen_random_uuid(),
  induction_key text not null unique check (induction_key <> ''),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  inducted_by uuid not null references auth.users(id) on delete restrict,
  inducted_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
alter table public.ss_hall_inductions enable row level security;
revoke all on public.ss_hall_inductions from public, anon, authenticated;
grant select on public.ss_hall_inductions to authenticated;
grant select, insert, update on public.ss_hall_inductions to service_role;
create policy ss_hall_owner_read on public.ss_hall_inductions
  for select to authenticated using ((select public.ss_is_owner()));

commit;
