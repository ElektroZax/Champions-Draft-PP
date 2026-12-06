-- Public, player-safe projections. Raw player, roster and held-item tables stay private.
create or replace view public.public_player_directory
with (security_barrier = true) as
select
  p.id as player_id,
  p.username,
  p.credits,
  count(r.id)::integer as roster_size,
  coalesce(sum(pp.assigned_power), 0)::integer as total_power
from public.players p
left join public.rosters r on r.player_id = p.id
left join public.pokemon_pool pp on pp.id = r.pokemon_id
where p.role = 'player' and p.status = 'approved'
group by p.id, p.username, p.credits;

create or replace view public.public_player_rosters
with (security_barrier = true) as
select
  p.id as player_id,
  p.username,
  r.id as roster_entry_id,
  r.purchase_price,
  r.acquired_at,
  pp.species_name,
  pp.showdown_id,
  pp.type_one,
  pp.type_two,
  pp.assigned_power,
  pp.tier
from public.players p
join public.rosters r on r.player_id = p.id
join public.pokemon_pool pp on pp.id = r.pokemon_id
where p.role = 'player' and p.status = 'approved';

revoke all on public.public_player_directory from public, anon, authenticated;
revoke all on public.public_player_rosters from public, anon, authenticated;
grant select on public.public_player_directory to service_role;
grant select on public.public_player_rosters to service_role;

-- The public auction projection now exposes both reviewed clues, never the species
-- or exact BST until the auction has settled.
create or replace view public.public_auction_state
with (security_barrier = true) as
select
  a.id,
  a.auction_number,
  a.round_number,
  a.status,
  a.current_bid,
  a.highest_bidder_id,
  bidder.username as highest_bidder_username,
  a.last_bid_at,
  a.closes_at,
  a.settled_at,
  p.tier as power_tier,
  p.revealed_type,
  p.hint,
  case when a.status in ('settled','skipped') then p.species_name else null end as revealed_species,
  case when a.status in ('settled','skipped') then p.assigned_power else null end as revealed_power,
  case when a.status in ('settled','skipped') then p.type_one else null end as revealed_type_one,
  case when a.status in ('settled','skipped') then p.type_two else null end as revealed_type_two,
  case when a.status in ('settled','skipped') then p.showdown_id else null end as revealed_showdown_id,
  p.hint_one,
  p.hint_two
from public.auctions a
join public.pokemon_pool p on p.id = a.pokemon_id
left join public.players bidder on bidder.id = a.highest_bidder_id;

revoke all on public.public_auction_state from public, anon, authenticated;
grant select on public.public_auction_state to service_role;
