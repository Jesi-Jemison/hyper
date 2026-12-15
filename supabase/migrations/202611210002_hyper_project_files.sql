begin;
create table public.hyper_project_files (
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null,
  id uuid not null,
  kind text not null check (kind in ('icon','file')),
  filename text not null check (length(filename) between 1 and 180),
  mime text not null check (mime in ('image/png','image/jpeg','image/webp','application/pdf','text/markdown','text/css','text/plain')),
  content bytea not null check (octet_length(content) between 1 and 4000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, project_id, id),
  check ((kind = 'icon') = (id = project_id))
);
alter table public.hyper_project_files enable row level security;
revoke all on public.hyper_project_files from public, anon, authenticated;
grant select, insert, update, delete on public.hyper_project_files to authenticated;
create policy hyper_project_file_owner on public.hyper_project_files
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
