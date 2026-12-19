-- Separate quota ledger; does not update the Habitat workspace or its revision.
create table habitat.transit_requests (
  user_id uuid not null,
  requested_at timestamptz not null default clock_timestamp()
);
alter table habitat.transit_requests enable row level security;
revoke all on habitat.transit_requests from public, anon, authenticated;
create index transit_requests_time_idx on habitat.transit_requests (requested_at);

-- Serialise the check and insertion across serverless instances. The quota
-- applies both globally and per user, even if individual requests fail.
create function habitat.consume_transit_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); now_at timestamptz := clock_timestamp();
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(724008182619);
  delete from habitat.transit_requests where requested_at < now_at - interval '1 day';
  if (select count(*) from habitat.transit_requests) >= 300
     or (select count(*) from habitat.transit_requests where user_id=uid) >= 100
     or (select count(*) from habitat.transit_requests where requested_at >= now_at - interval '1 minute') >= 20
     or (select count(*) from habitat.transit_requests where user_id=uid and requested_at >= now_at - interval '1 minute') >= 5
  then return false; end if;
  insert into habitat.transit_requests (user_id,requested_at) values (uid,now_at);
  return true;
end;
$$;
revoke all on function habitat.consume_transit_quota() from public, anon, authenticated;
grant usage on schema habitat to authenticated;
grant execute on function habitat.consume_transit_quota() to authenticated;
create function public.habitat_transit_quota() returns boolean
language sql security invoker set search_path = '' as $$
  select habitat.consume_transit_quota();
$$;
revoke all on function public.habitat_transit_quota() from public, anon, authenticated;
grant execute on function public.habitat_transit_quota() to authenticated;
