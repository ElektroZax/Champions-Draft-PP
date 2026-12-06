-- Safe, realtime-friendly projections. These tables contain no hidden Pokémon IDs,
-- balances, private player IDs, or held-item data.
create table if not exists public.auction_live_events (
  auction_id uuid primary key,
  auction_number integer not null,
  round_number integer not null,
  status text not null,
  current_bid integer not null,
  highest_bidder_username text,
  closes_at timestamptz,
  updated_at timestamptz not null default now()
);

create or replace function public.publish_auction_live_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_username text;
begin
  if new.highest_bidder_id is not null then
    select username into v_username from public.players where id = new.highest_bidder_id;
  end if;
  insert into public.auction_live_events(
    auction_id, auction_number, round_number, status, current_bid,
    highest_bidder_username, closes_at, updated_at
  ) values (
    new.id, new.auction_number, new.round_number, new.status::text, new.current_bid,
    v_username, new.closes_at, now()
  ) on conflict (auction_id) do update set
    auction_number = excluded.auction_number,
    round_number = excluded.round_number,
    status = excluded.status,
    current_bid = excluded.current_bid,
    highest_bidder_username = excluded.highest_bidder_username,
    closes_at = excluded.closes_at,
    updated_at = excluded.updated_at;
  return new;
end $$;

drop trigger if exists auctions_publish_live_event on public.auctions;
create trigger auctions_publish_live_event
after insert or update of status, current_bid, highest_bidder_id, closes_at on public.auctions
for each row execute function public.publish_auction_live_event();

-- Backfill the latest snapshot for auctions already in progress/completed.
insert into public.auction_live_events(
  auction_id, auction_number, round_number, status, current_bid,
  highest_bidder_username, closes_at, updated_at
)
select a.id, a.auction_number, a.round_number, a.status::text, a.current_bid,
       p.username, a.closes_at, now()
from public.auctions a left join public.players p on p.id = a.highest_bidder_id
on conflict (auction_id) do update set
  auction_number = excluded.auction_number,
  round_number = excluded.round_number,
  status = excluded.status,
  current_bid = excluded.current_bid,
  highest_bidder_username = excluded.highest_bidder_username,
  closes_at = excluded.closes_at,
  updated_at = excluded.updated_at;

-- Safe projections can be read by browser clients and subscribed to through Realtime.
alter table public.auction_live_events enable row level security;
drop policy if exists "anyone can read safe auction events" on public.auction_live_events;
create policy "anyone can read safe auction events" on public.auction_live_events
for select to anon, authenticated using (true);
grant select on public.auction_live_events to anon, authenticated, service_role;
grant all on public.auction_live_events to service_role;

alter table public.auction_live_events replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'auction_live_events'
  ) then
    alter publication supabase_realtime add table public.auction_live_events;
  end if;
end $$;

-- An admin can end the current auction immediately. It is settled through the
-- exact same settlement routine used by the cron, preserving atomic payouts.
create or replace function public.admin_force_stop_auction(p_admin_id uuid, p_auction_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_auction public.auctions%rowtype;
begin
  if not exists (
    select 1 from public.players
    where id = p_admin_id and role = 'admin' and status = 'approved'
  ) then raise exception 'FORBIDDEN'; end if;

  select * into v_auction from public.auctions
  where id = p_auction_id and status in ('active', 'paused')
  for update;
  if not found then raise exception 'NO_ACTIVE_AUCTION'; end if;

  update public.auctions
  set status = 'active', closes_at = now()
  where id = v_auction.id;

  perform public.settle_expired_auctions();

  insert into public.admin_audit_logs(admin_id, action, target_type, target_id, details)
  values (
    p_admin_id, 'force_stop_auction', 'auction', v_auction.id::text,
    jsonb_build_object('auction_number', v_auction.auction_number, 'previous_status', v_auction.status,
                       'final_bid', v_auction.current_bid, 'highest_bidder_id', v_auction.highest_bidder_id)
  );
end $$;

revoke all on function public.publish_auction_live_event() from public, anon, authenticated;
revoke all on function public.admin_force_stop_auction(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_force_stop_auction(uuid, uuid) to service_role;
