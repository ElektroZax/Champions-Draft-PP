-- 0006: final-evolution-only auction pool, player resale, and admin roster controls.
-- The importer is run after this migration to mark verified final-stage species.
alter table public.pokemon_pool
  add column if not exists is_final_evolution boolean not null default false;

-- Fail closed until the Showdown importer explicitly marks verified final stages.
update public.pokemon_pool
set legal_gen9_ag = false,
    is_final_evolution = false,
    updated_at = now();

create or replace function public.start_next_auction(p_admin_id uuid) returns public.auctions
language plpgsql security definer set search_path=public as $$
declare v_next integer; v_round integer; v_pokemon public.pokemon_pool%rowtype; v_auction public.auctions%rowtype;
begin
 if not exists(select 1 from public.players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 if exists(select 1 from public.auctions where status in ('active','paused')) then raise exception 'AUCTION_ALREADY_OPEN'; end if;
 select coalesce(max(auction_number),0)+1 into v_next from public.auctions;
 if v_next>60 then raise exception 'ALL_AUCTIONS_COMPLETE'; end if;
 v_round:=case when v_next<=20 then 1 when v_next<=40 then 2 else 3 end;
 select * into v_pokemon from public.pokemon_pool
 where legal_gen9_ag and is_final_evolution and not auctioned and not removed_from_pool
   and hint_approved and length(btrim(hint))>0
   and (revealed_type=type_one or revealed_type=type_two)
 order by gen_random_uuid() limit 1 for update skip locked;
 if not found then raise exception 'NO_FINAL_EVOLUTIONS_REMAINING'; end if;
 update public.pokemon_pool set auctioned=true,updated_at=now() where id=v_pokemon.id;
 insert into public.auctions(auction_number,round_number,pokemon_id,status)
 values(v_next,v_round,v_pokemon.id,'active') returning * into v_auction;
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,details)
 values(p_admin_id,'start_auction','auction',v_auction.id::text,
 jsonb_build_object('auction_number',v_next,'pokemon_id',v_pokemon.id,'final_evolution_only',true));
 insert into public.chat_messages(username_snapshot,message,message_type)
 values('SYSTEM','Auction #'||v_next||' has started. Bidding is open.','system');
 return v_auction;
end $$;

create or replace function public.sell_pokemon(p_player_id uuid,p_roster_id uuid) returns integer
language plpgsql security definer set search_path=public as $$
declare p public.players%rowtype; r public.rosters%rowtype; refund integer; species text;
begin
 select * into p from public.players where id=p_player_id for update;
 if not found or p.status<>'approved' or p.role<>'player' then raise exception 'PLAYER_NOT_ELIGIBLE'; end if;
 select rr.* into r from public.rosters rr where rr.id=p_roster_id and rr.player_id=p_player_id for update;
 if not found then raise exception 'ROSTER_ENTRY_NOT_FOUND'; end if;
 select species_name into species from public.pokemon_pool where id=r.pokemon_id;
 refund:=floor(r.purchase_price*0.5);
 delete from public.rosters where id=r.id;
 update public.pokemon_pool set removed_from_pool=true,updated_at=now() where id=r.pokemon_id;
 update public.players set credits=credits+refund,updated_at=now() where id=p.id returning * into p;
 insert into public.transactions(player_id,kind,amount,balance_after,reference_id,description)
 values(p.id,'pokemon_sale',refund,p.credits,r.id,'Sold '||species||' for 50% refund');
 insert into public.chat_messages(player_id,username_snapshot,message,message_type)
 values(p.id,p.username,'Sold '||species||' for '||refund||' credits.','system');
 return refund;
end $$;

create or replace function public.admin_add_pokemon(p_admin_id uuid,p_player_id uuid,p_pokemon_id uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_player public.players%rowtype; v_pokemon public.pokemon_pool%rowtype; v_roster_id uuid;
begin
 if not exists(select 1 from public.players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 select * into v_player from public.players where id=p_player_id and role='player' and status='approved' for update;
 if not found then raise exception 'PLAYER_NOT_ELIGIBLE'; end if;
 select * into v_pokemon from public.pokemon_pool
 where id=p_pokemon_id and legal_gen9_ag and is_final_evolution and not auctioned and not removed_from_pool for update;
 if not found then raise exception 'POKEMON_NOT_AVAILABLE_IN_FINAL_POOL'; end if;
 if (select count(*) from public.rosters where player_id=p_player_id)>=6 then raise exception 'ROSTER_FULL'; end if;
 insert into public.rosters(player_id,pokemon_id,purchase_price) values(p_player_id,p_pokemon_id,0) returning id into v_roster_id;
 update public.pokemon_pool set removed_from_pool=true,updated_at=now() where id=p_pokemon_id;
 insert into public.transactions(player_id,kind,amount,balance_after,reference_id,description)
 values(p_player_id,'admin_adjustment',0,v_player.credits,v_roster_id,'Admin added '||v_pokemon.species_name||' to roster at no charge');
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,details)
 values(p_admin_id,'admin_add_pokemon','roster',v_roster_id::text,jsonb_build_object('player_id',p_player_id,'pokemon_id',p_pokemon_id,'species',v_pokemon.species_name));
 insert into public.chat_messages(username_snapshot,message,message_type)
 values('SYSTEM',v_pokemon.species_name||' was added to '||v_player.username||'''s roster by an admin.','system');
 return v_roster_id;
end $$;

create or replace function public.admin_remove_pokemon(p_admin_id uuid,p_roster_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_roster public.rosters%rowtype; v_player public.players%rowtype; v_species text;
begin
 if not exists(select 1 from public.players where id=p_admin_id and role='admin' and status='approved') then raise exception 'FORBIDDEN'; end if;
 select * into v_roster from public.rosters where id=p_roster_id for update;
 if not found then raise exception 'ROSTER_ENTRY_NOT_FOUND'; end if;
 select * into v_player from public.players where id=v_roster.player_id for update;
 select species_name into v_species from public.pokemon_pool where id=v_roster.pokemon_id;
 delete from public.rosters where id=v_roster.id;
 update public.pokemon_pool set removed_from_pool=true,updated_at=now() where id=v_roster.pokemon_id;
 insert into public.transactions(player_id,kind,amount,balance_after,reference_id,description)
 values(v_player.id,'admin_adjustment',0,v_player.credits,v_roster.id,'Admin removed '||v_species||' from roster; no credit adjustment');
 insert into public.admin_audit_logs(admin_id,action,target_type,target_id,details)
 values(p_admin_id,'admin_remove_pokemon','roster',v_roster.id::text,jsonb_build_object('player_id',v_player.id,'pokemon_id',v_roster.pokemon_id,'species',v_species));
 insert into public.chat_messages(username_snapshot,message,message_type)
 values('SYSTEM',v_species||' was removed from '||v_player.username||'''s roster by an admin.','system');
end $$;

revoke all on function public.start_next_auction(uuid) from public, anon, authenticated;
revoke all on function public.sell_pokemon(uuid,uuid) from public, anon, authenticated;
revoke all on function public.admin_add_pokemon(uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.admin_remove_pokemon(uuid,uuid) from public, anon, authenticated;
grant execute on function public.start_next_auction(uuid) to service_role;
grant execute on function public.sell_pokemon(uuid,uuid) to service_role;
grant execute on function public.admin_add_pokemon(uuid,uuid,uuid) to service_role;
grant execute on function public.admin_remove_pokemon(uuid,uuid) to service_role;

create index if not exists pokemon_pool_final_available_idx
on public.pokemon_pool(auctioned,removed_from_pool)
where legal_gen9_ag and is_final_evolution;
