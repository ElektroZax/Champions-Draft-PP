-- Run after applying migrations 0001, 0002, and 0003.
-- Expected: service_role can access sensitive tables and execute server RPCs;
-- anon/authenticated cannot read sensitive base tables.

select
  rolname,
  rolbypassrls
from pg_roles
where rolname in ('service_role', 'anon', 'authenticated')
order by rolname;

select
  has_table_privilege('service_role', 'public.players', 'select') as service_role_can_read_players,
  has_table_privilege('service_role', 'public.players', 'insert') as service_role_can_insert_players,
  has_table_privilege('anon', 'public.players', 'select') as anon_can_read_players,
  has_table_privilege('authenticated', 'public.players', 'select') as authenticated_can_read_players,
  has_table_privilege('service_role', 'public.sessions', 'insert') as service_role_can_create_sessions;

select
  has_function_privilege('service_role', 'public.admin_approve_player(uuid, uuid)', 'execute') as service_role_can_approve,
  has_function_privilege('service_role', 'public.place_bid(uuid, uuid, integer)', 'execute') as service_role_can_bid,
  has_function_privilege('service_role', 'public.settle_expired_auctions()', 'execute') as service_role_can_settle,
  has_function_privilege('anon', 'public.place_bid(uuid, uuid, integer)', 'execute') as anon_can_call_bid_rpc;
