begin;
create table public.bullet_workspaces (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision integer not null default 1 check (revision>0),
 records jsonb not null check(jsonb_typeof(records)='array'),
 updated_at timestamptz not null default now()
);
alter table public.bullet_workspaces enable row level security;
revoke all on public.bullet_workspaces from public, anon, authenticated;
grant select, insert, update on public.bullet_workspaces to authenticated;
create policy bullet_workspace_owner on public.bullet_workspaces
 for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
