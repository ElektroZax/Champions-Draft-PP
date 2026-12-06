-- 0002: safe auction presentation and single-clue event model
alter table pokemon_pool add column if not exists revealed_type text;
alter table pokemon_pool add column if not exists hint text;
alter table pokemon_pool add column if not exists hint_approved boolean not null default false;

update pokemon_pool
set revealed_type = coalesce(revealed_type, type_one),
    hint = coalesce(hint, nullif(btrim(hint_one), '')),
    hint_approved = (nullif(btrim(hint_one), '') is not null)
where revealed_type is null or hint is null;

alter table pokemon_pool alter column revealed_type set not null;
alter table pokemon_pool add constraint pokemon_revealed_type_valid
  check (revealed_type = type_one or revealed_type = type_two);

-- This view is the only auction payload intended for player-facing screens.
-- Identity and exact BST are NULL until the auction has settled or been skipped.
create or replace view public_auction_state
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
  case when a.status in ('settled','skipped') then p.showdown_id else null end as revealed_showdown_id
from auctions a
join pokemon_pool p on p.id = a.pokemon_id
left join players bidder on bidder.id = a.highest_bidder_id;

grant select on public_auction_state to anon, authenticated, service_role;

-- Require a reviewed one-type clue and one approved descriptive hint before auction.
create or replace function start_next_auction(p_admin_id uuid) returns auctions
language plpgsql security definer set search_path=public as $$
declare v_next integer; v_round integer; v_pokemon pokemon_pool%rowtype; v_auction auctions%rowtype;
begin
 if not exists(select 1 from players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 if exists(select 1 from auctions where status in ('active','paused')) then raise exception 'AUCTION_ALREADY_OPEN'; end if;
 select coalesce(max(auction_number),0)+1 into v_next from auctions;
 if v_next>60 then raise exception 'ALL_AUCTIONS_COMPLETE'; end if;
 v_round:=case when v_next<=20 then 1 when v_next<=40 then 2 else 3 end;
 select * into v_pokemon from pokemon_pool
 where legal_gen9_ag and not auctioned and not removed_from_pool
   and hint_approved and length(btrim(hint))>0
   and (revealed_type=type_one or revealed_type=type_two)
 order by gen_random_uuid() limit 1 for update skip locked;
 if not found then raise exception 'NO_CONFIGURED_POKEMON_REMAINING'; end if;
 update pokemon_pool set auctioned=true,updated_at=now() where id=v_pokemon.id;
 insert into auctions(auction_number,round_number,pokemon_id,status)
 values(v_next,v_round,v_pokemon.id,'active') returning * into v_auction;
 insert into admin_audit_logs(admin_id,action,target_type,target_id,details)
 values(p_admin_id,'start_auction','auction',v_auction.id::text,
 jsonb_build_object('auction_number',v_next,'pokemon_id',v_pokemon.id));
 insert into chat_messages(username_snapshot,message,message_type)
 values('SYSTEM','Auction #'||v_next||' has started. Bidding is open.','system');
 return v_auction;
end $$;

revoke all on function start_next_auction(uuid) from public;
grant execute on function start_next_auction(uuid) to service_role;

-- Do not let player JWTs inspect raw auction rows (which contain private pokemon_id).
drop policy if exists "players can read auction state" on auctions;
revoke select on auctions from anon, authenticated;
