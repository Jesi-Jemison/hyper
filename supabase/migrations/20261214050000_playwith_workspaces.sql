begin;
create table public.playwith_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  data jsonb not null check (jsonb_typeof(data) = 'object' and data @> '{"version":1}'::jsonb
    and octet_length(data::text) <= 3000000),
  updated_at timestamptz not null default now()
);
alter table public.playwith_workspaces enable row level security;
revoke all on public.playwith_workspaces from public, anon, authenticated;
grant select, delete on public.playwith_workspaces to authenticated;
grant insert (user_id, revision, data, updated_at), update (revision, data, updated_at)
  on public.playwith_workspaces to authenticated;
create policy playwith_workspace_owner on public.playwith_workspaces
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
