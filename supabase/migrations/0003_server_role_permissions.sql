-- 0003: explicit server-role privileges and browser-role least privilege.
-- The application performs sensitive database work from trusted server actions
-- using SUPABASE_SERVICE_ROLE_KEY. Browser roles must not read password hashes,
-- session tokens, bids, raw Pokémon records, balances, or private roster data.

grant usage on schema public to service_role, anon, authenticated;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Ensure tables created by future migrations are also accessible to the server role.
alter default privileges for role postgres in schema public
  grant all privileges on tables to service_role;
alter default privileges for role postgres in schema public
  grant all privileges on sequences to service_role;

-- Remove direct browser access to base tables. The app's server-side client
-- remains able to access these using the service_role key.
revoke all privileges on table
  public.players,
  public.sessions,
  public.pokemon_pool,
  public.auctions,
  public.bids,
  public.rosters,
  public.transactions,
  public.chat_messages,
  public.held_items,
  public.admin_audit_logs,
  public.event_settings,
  public.quest_definitions,
  public.quest_snapshots,
  public.quest_results,
  public.quest_evaluations
from anon, authenticated;

-- Only intentionally safe projections are available to browser roles.
grant select on public.public_auction_state to anon, authenticated, service_role;
grant select on public.leaderboard_view to anon, authenticated, service_role;

-- SECURITY DEFINER functions accept player/admin IDs as parameters. They must
-- only be callable by the trusted server, which derives those IDs from sessions.
revoke all on function public.admin_approve_player(uuid, uuid) from public, anon, authenticated;
revoke all on function public.start_next_auction(uuid) from public, anon, authenticated;
revoke all on function public.place_bid(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.settle_expired_auctions() from public, anon, authenticated;
revoke all on function public.purchase_held_item(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.sell_pokemon(uuid, uuid) from public, anon, authenticated;

grant execute on function public.admin_approve_player(uuid, uuid) to service_role;
grant execute on function public.start_next_auction(uuid) to service_role;
grant execute on function public.place_bid(uuid, uuid, integer) to service_role;
grant execute on function public.settle_expired_auctions() to service_role;
grant execute on function public.purchase_held_item(uuid, uuid, uuid) to service_role;
grant execute on function public.sell_pokemon(uuid, uuid) to service_role;
