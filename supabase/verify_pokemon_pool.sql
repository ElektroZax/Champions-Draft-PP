select
  count(*) as total_imported,
  count(*) filter (where legal_gen9_ag) as gen9_ag_eligible,
  count(*) filter (where legal_gen9_ag and hint_approved and length(btrim(hint)) > 0 and revealed_type in (type_one, type_two)) as auction_ready,
  count(*) filter (where legal_gen9_ag and not auctioned and not removed_from_pool and hint_approved and length(btrim(hint)) > 0 and revealed_type in (type_one, type_two)) as ready_and_available
from public.pokemon_pool;

select tier, count(*) as pokemon_count, min(assigned_power) as min_bst, max(assigned_power) as max_bst
from public.pokemon_pool
where legal_gen9_ag
group by tier
order by case tier when 'LOW' then 1 when 'LOW/MED' then 2 when 'MED' then 3 when 'MED/HIGH' then 4 when 'HIGH' then 5 end;

select species_name, showdown_id, assigned_power as bst, tier, type_one, type_two, designated_ability
from public.pokemon_pool
where legal_gen9_ag
order by assigned_power desc
limit 10;
