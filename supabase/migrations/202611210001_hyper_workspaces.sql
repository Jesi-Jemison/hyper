-- Dedicated, user-owned Hyper workspace snapshots in the existing REST API schema.
begin;
create table public.hyper_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);

alter table public.hyper_workspaces enable row level security;
revoke all on table public.hyper_workspaces from public, anon, authenticated;
grant select, insert, update on table public.hyper_workspaces to authenticated;

create policy hyper_workspace_read on public.hyper_workspaces
  for select to authenticated using ((select auth.uid()) = user_id);
create policy hyper_workspace_insert on public.hyper_workspaces
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy hyper_workspace_update on public.hyper_workspaces
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
