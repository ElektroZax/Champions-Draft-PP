create extension if not exists pgcrypto;
create type player_role as enum ('admin','player');
create type player_status as enum ('pending','approved','rejected','kicked');
create type power_tier as enum ('LOW','LOW/MED','MED','MED/HIGH','HIGH');
create type auction_status as enum ('active','paused','settled','skipped');
create type transaction_kind as enum ('initial_credit','auction_win','held_item','pokemon_sale','quest_reward','admin_adjustment');

create table players (
 id uuid primary key default gen_random_uuid(), username varchar(20) not null unique,
 password_hash text not null, role player_role not null default 'player', status player_status not null default 'pending',
 credits integer not null default 0 check (credits >= 0), must_change_password boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table sessions (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references players(id) on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null, created_at timestamptz not null default now()
);
create index sessions_expiry_idx on sessions(expires_at);

create table pokemon_pool (
 id uuid primary key default gen_random_uuid(), species_name text not null, showdown_id text not null,
 type_one text not null, type_two text, evolution_family text not null,
 base_hp integer not null check(base_hp>=1), base_attack integer not null check(base_attack>=1),
 base_defense integer not null check(base_defense>=1), base_sp_attack integer not null check(base_sp_attack>=1),
 base_sp_defense integer not null check(base_sp_defense>=1), base_speed integer not null check(base_speed>=1),
 designated_ability text not null, assigned_power integer not null check(assigned_power>0), tier power_tier not null,
 hint_one text not null, hint_two text not null, legal_gen9_ag boolean not null default false,
 auctioned boolean not null default false, removed_from_pool boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(showdown_id)
);
create index pokemon_pool_available_idx on pokemon_pool(auctioned,removed_from_pool) where legal_gen9_ag;
create table held_items (
 id uuid primary key default gen_random_uuid(), canonical_name text not null unique,
 showdown_id text not null unique, legal_gen9_ag boolean not null default false,
 description text, is_held_item boolean not null default true
);
create table auctions (
 id uuid primary key default gen_random_uuid(), auction_number integer not null unique check(auction_number between 1 and 60),
 round_number integer not null check(round_number between 1 and 3), pokemon_id uuid not null unique references pokemon_pool(id),
 status auction_status not null default 'active', current_bid integer not null default 0 check(current_bid>=0),
 highest_bidder_id uuid references players(id), last_bid_at timestamptz, closes_at timestamptz,
 paused_remaining_ms integer, settled_at timestamptz, created_at timestamptz not null default now(),
 check ((current_bid=0 and highest_bidder_id is null) or (current_bid>0 and highest_bidder_id is not null))
);
create unique index one_live_auction on auctions((true)) where status in ('active','paused');
create table bids (
 id uuid primary key default gen_random_uuid(), auction_id uuid not null references auctions(id),
 player_id uuid not null references players(id), amount integer not null check(amount>0 and amount%100=0),
 created_at timestamptz not null default now()
);
create index bids_auction_created_idx on bids(auction_id,created_at desc);
create table rosters (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references players(id),
 pokemon_id uuid not null unique references pokemon_pool(id), purchase_price integer not null check(purchase_price>=0),
 held_item_id uuid references held_items(id), acquired_at timestamptz not null default now(),
 unique(player_id,pokemon_id)
);
create index rosters_player_idx on rosters(player_id);
create table transactions (
 id uuid primary key default gen_random_uuid(), player_id uuid not null references players(id),
 kind transaction_kind not null, amount integer not null, balance_after integer not null check(balance_after>=0),
 reference_id uuid, description text not null, created_at timestamptz not null default now()
);
create index transactions_player_idx on transactions(player_id,created_at desc);
create table chat_messages (
 id uuid primary key default gen_random_uuid(), player_id uuid references players(id),
 username_snapshot text not null, message text not null check(length(message) between 1 and 500),
 message_type text not null default 'player' check(message_type in ('player','system','admin')),
 deleted_at timestamptz, created_at timestamptz not null default now()
);
create index chat_recent_idx on chat_messages(created_at desc) where deleted_at is null;
create table event_settings (
 id integer primary key default 1 check(id=1), current_round integer not null default 1 check(current_round between 1 and 3),
 chat_paused boolean not null default false, event_paused boolean not null default false,
 updated_at timestamptz not null default now()
);
insert into event_settings(id) values(1) on conflict do nothing;
create table quest_definitions (
 id integer primary key, name text not null, difficulty text not null check(difficulty in ('Easy','Medium','Hard')),
 description text not null, active_rounds integer[] not null default array[1,2], created_at timestamptz not null default now()
);
create table quest_snapshots (
 id uuid primary key default gen_random_uuid(), round_number integer not null check(round_number in (1,2)),
 player_id uuid not null references players(id), roster_data jsonb not null, captured_at timestamptz not null default now(),
 unique(round_number,player_id)
);
create table quest_results (
 id uuid primary key default gen_random_uuid(), round_number integer not null check(round_number in (1,2)),
 quest_id integer not null references quest_definitions(id), player_id uuid not null references players(id),
 score numeric not null, placement integer not null, reward integer not null check(reward>=0),
 created_at timestamptz not null default now(), unique(round_number,quest_id,player_id)
);
create table quest_evaluations (
 round_number integer primary key check(round_number in (1,2)), evaluated_at timestamptz not null default now(),
 total_rewards integer not null default 0
);
create table admin_audit_logs (
 id uuid primary key default gen_random_uuid(), admin_id uuid not null references players(id),
 action text not null, target_type text, target_id text, details jsonb not null default '{}',
 created_at timestamptz not null default now()
);

create view leaderboard_view as
 select p.id as player_id,p.username,coalesce(sum(pp.assigned_power),0)::integer as total_power,
 count(r.id)::integer as roster_size
 from players p left join rosters r on r.player_id=p.id left join pokemon_pool pp on pp.id=r.pokemon_id
 where p.role='player' and p.status='approved' group by p.id,p.username;

create or replace function admin_approve_player(p_admin_id uuid,p_player_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_player players%rowtype;
begin
 if not exists(select 1 from players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 select * into v_player from players where id=p_player_id for update;
 if not found or v_player.status<>'pending' then raise exception 'PLAYER_NOT_PENDING'; end if;
 update players set status='approved',credits=6000,updated_at=now() where id=p_player_id;
 insert into transactions(player_id,kind,amount,balance_after,description) values(p_player_id,'initial_credit',6000,6000,'Initial event credits');
 insert into admin_audit_logs(admin_id,action,target_type,target_id,details) values(p_admin_id,'approve_player','player',p_player_id::text,'{}');
end $$;

create or replace function start_next_auction(p_admin_id uuid) returns auctions language plpgsql security definer set search_path=public as $$
declare v_next integer; v_round integer; v_pokemon pokemon_pool%rowtype; v_auction auctions%rowtype;
begin
 if not exists(select 1 from players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 if exists(select 1 from auctions where status in ('active','paused')) then raise exception 'AUCTION_ALREADY_OPEN'; end if;
 select coalesce(max(auction_number),0)+1 into v_next from auctions;
 if v_next>60 then raise exception 'ALL_AUCTIONS_COMPLETE'; end if;
 v_round:=case when v_next<=20 then 1 when v_next<=40 then 2 else 3 end;
 select * into v_pokemon from pokemon_pool where legal_gen9_ag and not auctioned and not removed_from_pool order by gen_random_uuid() limit 1 for update skip locked;
 if not found then raise exception 'NO_POKEMON_REMAINING'; end if;
 update pokemon_pool set auctioned=true,updated_at=now() where id=v_pokemon.id;
 insert into auctions(auction_number,round_number,pokemon_id,status) values(v_next,v_round,v_pokemon.id,'active') returning * into v_auction;
 insert into admin_audit_logs(admin_id,action,target_type,target_id,details) values(p_admin_id,'start_auction','auction',v_auction.id::text,jsonb_build_object('auction_number',v_next,'pokemon_id',v_pokemon.id));
 insert into chat_messages(username_snapshot,message,message_type) values('SYSTEM','Auction #'||v_next||' has started. Bidding is open.','system');
 return v_auction;
end $$;

create or replace function place_bid(p_player_id uuid,p_auction_id uuid,p_amount integer) returns auctions language plpgsql security definer set search_path=public as $$
declare a auctions%rowtype; p players%rowtype; roster_count integer;
begin
 if p_amount<100 or p_amount%100<>0 then raise exception 'INVALID_BID_INCREMENT'; end if;
 select * into p from players where id=p_player_id for update;
 if not found or p.role<>'player' or p.status<>'approved' then raise exception 'PLAYER_NOT_ELIGIBLE'; end if;
 select * into a from auctions where id=p_auction_id for update;
 if not found or a.status<>'active' then raise exception 'AUCTION_NOT_OPEN'; end if;
 if a.closes_at is not null and now()>=a.closes_at then raise exception 'BIDDING_CLOSED'; end if;
 select count(*) into roster_count from rosters where player_id=p_player_id;
 if roster_count>=6 then raise exception 'ROSTER_FULL'; end if;
 if a.highest_bidder_id=p_player_id then raise exception 'ALREADY_HIGHEST_BIDDER'; end if;
 if p_amount<=a.current_bid then raise exception 'BID_TOO_LOW'; end if;
 if p_amount>p.credits then raise exception 'INSUFFICIENT_CREDITS'; end if;
 update auctions set current_bid=p_amount,highest_bidder_id=p_player_id,last_bid_at=now(),closes_at=now()+interval '10 seconds' where id=a.id returning * into a;
 insert into bids(auction_id,player_id,amount) values(a.id,p_player_id,p_amount);
 insert into chat_messages(player_id,username_snapshot,message,message_type) values(p_player_id,p.username,'Bid placed: '||p_amount||' credits on auction #'||a.auction_number,'system');
 return a;
end $$;

create or replace function settle_expired_auctions() returns integer language plpgsql security definer set search_path=public as $$
declare a auctions%rowtype; pp pokemon_pool%rowtype; p players%rowtype; n integer:=0;
begin
 for a in select * from auctions where status='active' and closes_at is not null and closes_at<=now() for update skip locked loop
   select * into pp from pokemon_pool where id=a.pokemon_id;
   if a.highest_bidder_id is null then
     update auctions set status='skipped',settled_at=now() where id=a.id;
     insert into chat_messages(username_snapshot,message,message_type) values('SYSTEM','Auction #'||a.auction_number||' ended without bids. Pokémon skipped.','system');
   else
     select * into p from players where id=a.highest_bidder_id for update;
     if p.credits<a.current_bid or (select count(*) from rosters where player_id=p.id)>=6 then
       update auctions set status='skipped',settled_at=now() where id=a.id;
       insert into chat_messages(username_snapshot,message,message_type) values('SYSTEM','Auction #'||a.auction_number||' could not be settled; admin review required.','system');
     else
       update players set credits=credits-a.current_bid,updated_at=now() where id=p.id returning * into p;
       insert into rosters(player_id,pokemon_id,purchase_price) values(p.id,pp.id,a.current_bid);
       insert into transactions(player_id,kind,amount,balance_after,reference_id,description) values(p.id,'auction_win',-a.current_bid,p.credits,a.id,'Won auction #'||a.auction_number||' · '||pp.species_name);
       update auctions set status='settled',settled_at=now() where id=a.id;
       insert into chat_messages(username_snapshot,message,message_type) values('SYSTEM',p.username||' won auction #'||a.auction_number||' and revealed '||pp.species_name||' ('||pp.assigned_power||' power).','system');
     end if;
   end if;
   n:=n+1;
 end loop;
 return n;
end $$;

create or replace function purchase_held_item(p_player_id uuid,p_roster_id uuid,p_item_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare p players%rowtype; r rosters%rowtype; it held_items%rowtype;
begin
 select * into p from players where id=p_player_id for update;
 if p.status<>'approved' or p.role<>'player' then raise exception 'PLAYER_NOT_ELIGIBLE'; end if;
 select * into r from rosters where id=p_roster_id and player_id=p_player_id for update;
 if not found then raise exception 'ROSTER_ENTRY_NOT_FOUND'; end if;
 if r.held_item_id is not null then raise exception 'ITEM_ALREADY_ASSIGNED'; end if;
 select * into it from held_items where id=p_item_id and legal_gen9_ag and is_held_item;
 if not found then raise exception 'ILLEGAL_ITEM'; end if;
 if p.credits<200 then raise exception 'INSUFFICIENT_CREDITS'; end if;
 update players set credits=credits-200 where id=p.id returning * into p;
 update rosters set held_item_id=it.id where id=r.id;
 insert into transactions(player_id,kind,amount,balance_after,reference_id,description) values(p.id,'held_item',-200,p.credits,r.id,'Purchased '||it.canonical_name);
 insert into chat_messages(player_id,username_snapshot,message,message_type) values(p.id,p.username,'Purchased '||it.canonical_name||' for a roster Pokémon.','system');
end $$;

create or replace function sell_pokemon(p_player_id uuid,p_roster_id uuid) returns integer language plpgsql security definer set search_path=public as $$
declare p players%rowtype; r rosters%rowtype; refund integer; species text;
begin
 select * into p from players where id=p_player_id for update;
 select rr.* into r from rosters rr where rr.id=p_roster_id and rr.player_id=p_player_id for update;
 if not found then raise exception 'ROSTER_ENTRY_NOT_FOUND'; end if;
 select species_name into species from pokemon_pool where id=r.pokemon_id;
 refund:=floor(r.purchase_price*0.5);
 delete from rosters where id=r.id;
 update players set credits=credits+refund where id=p.id returning * into p;
 insert into transactions(player_id,kind,amount,balance_after,reference_id,description) values(p.id,'pokemon_sale',refund,p.credits,r.id,'Sold '||species||' for 50% refund');
 insert into chat_messages(player_id,username_snapshot,message,message_type) values(p.id,p.username,'Sold '||species||' for '||refund||' credits.','system');
 return refund;
end $$;

alter table players enable row level security;
alter table sessions enable row level security;
alter table pokemon_pool enable row level security;
alter table auctions enable row level security;
alter table bids enable row level security;
alter table rosters enable row level security;
alter table transactions enable row level security;
alter table chat_messages enable row level security;
alter table held_items enable row level security;
alter table admin_audit_logs enable row level security;
-- All writes to sensitive tables are performed through server-side service-role code and SECURITY DEFINER RPCs.
-- No direct player-table SELECT policy: it contains password hashes. Read public profile fields through a dedicated safe view if needed.
create policy "players can read auction state" on auctions for select using(true);
create policy "players can read legal held items" on held_items for select using(legal_gen9_ag and is_held_item);
create policy "players can read visible chat" on chat_messages for select using(deleted_at is null);
create policy "players can read leaderboard roster rows" on rosters for select using(true);
revoke all on function start_next_auction(uuid) from public;
revoke all on function place_bid(uuid,uuid,integer) from public;
revoke all on function settle_expired_auctions() from public;
revoke all on function purchase_held_item(uuid,uuid,uuid) from public;
revoke all on function sell_pokemon(uuid,uuid) from public;
grant execute on function start_next_auction(uuid) to service_role;
grant execute on function place_bid(uuid,uuid,integer) to service_role;
grant execute on function settle_expired_auctions() to service_role;
grant execute on function purchase_held_item(uuid,uuid,uuid) to service_role;
grant execute on function sell_pokemon(uuid,uuid) to service_role;

insert into quest_definitions(id,name,difficulty,description) values
(1,'Type Diversity','Medium','Own the greatest number of distinct Pokémon types. Dual types count as both.'),
(2,'Type Specialist','Medium','Own the greatest number of Pokémon sharing one type.'),
(3,'Powerhouse','Hard','Highest combined assigned Pokémon power.'),
(4,'Legend Collector','Medium','Own the most Pokémon in the HIGH power tier.'),
(5,'Underdog Squad','Hard','Own the most Pokémon in the LOW power tier.'),
(6,'Evolution Collector','Hard','Own the most Pokémon from one evolution family.'),
(7,'Speed Demons','Medium','Highest combined base Speed.'),
(8,'Heavy Hitters','Medium','Highest combined base Attack plus Special Attack.'),
(9,'Defensive Wall','Medium','Highest combined base Defense plus Special Defense.'),
(10,'Ability Collector','Easy','Own the most Pokémon sharing the same designated ability.')
on conflict(id) do nothing;
