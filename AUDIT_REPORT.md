# CobbleAsia Champion's Draft — implementation update

This archive is based on the previously refined project and adds the following functionality:

- Gen 9 Pokémon Showdown data importer (`npm run import:pokemon`) with dry-run preview and explicit `--apply` mode.
- Assigned power is the sum of six base stats (BST); five tiers are assigned by quintiles over distinct BST values so identical BST values always share a tier.
- Two factual clues per Pokémon (top two base stats and designated ability), approved automatically by the importer, plus a revealed type clue.
- The importer selects only final-stage evolutions and single-stage Pokémon and preserves auction/roster state when refreshing the pool.
- Safe player directory and public roster projections: approved players can see other approved players' usernames, credits, roster species, types, power, tiers and purchase prices. Held-item data is deliberately excluded from public projections.
- Player profile pages at `/players` and `/players/[id]`.
- In-app chat at `/chat`, with authenticated server API, 500-character cap, five messages per ten seconds per player, event pause support and admin/system message styling.
- Auction presentation displays both generated clues.
- Persistent chat dock is mounted in the authenticated app shell and remains available across page navigation; chat uses authenticated 1.5-second polling to avoid making private messages publicly readable.
- Navigation is a persistent left sidebar and chat is a real right sidebar on desktop, with responsive behavior on smaller screens.
- Auction state uses Supabase Realtime through a narrowly scoped public-safe event table, with a 10-second safety refresh. The browser never subscribes to raw auction or Pokémon tables.
- Admin control room includes a confirmed Force Stop Auction action, add-to-player roster controls, and delete-from-any-roster controls.
- Players can sell their own Pokémon for 50% of the recorded purchase price.
- Quest Board computes live current-roster validation, scores, placements, and projected rewards. The Force Stop Auction RPC closes and settles through the same atomic settlement function as the cron, and writes an audit log.

## Deployment steps

1. Commit and deploy the source.
2. Apply `supabase/migrations/0004_public_players_and_chat.sql` after migrations 0001–0003.
3. Apply `supabase/migrations/0005_realtime_and_admin_force_stop.sql` after migration 0004.
4. Apply `supabase/migrations/0006_final_evolution_sales_admin.sql` after migration 0005.
5. In the project directory run `npm install`.
6. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) and `SUPABASE_SERVICE_ROLE_KEY` in the local PowerShell session.
7. Run `npm run import:pokemon` first (dry run), review the number and tier distribution, then run `npm run import:pokemon -- --apply`.
8. Run `supabase/verify_pokemon_pool.sql` in Supabase SQL Editor. Require at least 60 ready-and-available Pokémon before starting auctions.

## Verification caveats

This archive was statically reviewed, but a full Next.js build, package installation, live Supabase migration, Showdown import and end-to-end chat/roster test were not executable in this environment. Run `npm install`, `npm run typecheck`, and `npm run build` locally or through Vercel before using it for the live event. The chat rate limit is application-level best effort, not a distributed limiter. The importer relies on the current Pokémon Showdown npm package/Dex version; pin and record the installed package version for a fixed event pool. The auto-generated clues are factual stat/ability clues, not human-authored riddles, and should be reviewed for event quality before launch.
