-- A trusted membership belongs to the verified Auth account across email changes.
-- This migration never provisions, transfers, or deletes membership.
begin;

create or replace function public.ss_is_owner()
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
        and identity.is_anonymous is false
    );
$$;

commit;
