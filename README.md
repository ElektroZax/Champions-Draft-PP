# CobbleAsia Champion's Draft

Next.js App Router + TypeScript + Tailwind + Supabase foundation for the CobbleAsia Pokémon auction event.

This repository is an improved, security-hardened revision of the supplied archive. It is **not certified as a complete production event system**: the required external Supabase project, real catalogue, migration execution, and live deployment tests cannot be performed from this source package alone. See `AUDIT_REPORT.md` for the exact scope and remaining work.

## Requirements

- Node.js 20.11+
- A Supabase project
- A Vercel project (or another Node.js host)
- A trusted scheduler capable of invoking auction settlement more frequently than once per minute if the event uses 10-second auction expiry

## Environment variables

Create `.env.local` locally. Do not commit it.

| Variable | Required | Purpose |
|---|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | If browser Supabase client is used | Public anon/publishable key; designed to be public |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Legacy `service_role` key or supported Supabase server secret; server only |
| `SESSION_SECRET` | Yes | Random secret, at least 32 characters, used to sign session-token hashes |
| `APP_ORIGIN` | Yes in production | Exact site origin, e.g. `https://your-domain.vercel.app` |
| `CRON_SECRET` | Yes for cron endpoint | Separate random secret for settlement endpoint |
| `ADMIN_USERNAME` | Optional | Initial admin username, defaults to `admin` |
| `ADMIN_INITIAL_PASSWORD` | Seed only | Set temporarily in local `.env.local` or shell; never commit |
| `SHOWDOWN_REPO_URL` | Optional | Reference URL for catalogue tooling |

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public values. **Never** prefix the service-role key with `NEXT_PUBLIC_`. The app's server database client intentionally reads only `SUPABASE_SERVICE_ROLE_KEY` and validates the legacy JWT role claim when applicable. It accepts `SUPABASE_URL` as a fallback for the URL, but the browser-facing URL should remain `NEXT_PUBLIC_SUPABASE_URL`.

Generate independent secrets locally:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run it separately for `SESSION_SECRET` and `CRON_SECRET`.

## Local setup

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the values above.
3. Apply SQL migrations in this exact order in Supabase SQL Editor:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_public_auction_and_clues.sql`
   - `supabase/migrations/0003_server_role_permissions.sql`
   - `supabase/migrations/0004_public_players_and_chat.sql`
   - `supabase/migrations/0005_realtime_and_admin_force_stop.sql`
   - `supabase/migrations/0006_final_evolution_sales_admin.sql`
4. Seed the first admin from the project directory. The script reads `.env.local`:

```powershell
$env:ADMIN_USERNAME="admin"
$env:ADMIN_INITIAL_PASSWORD="ChooseAUniqueStrongPassword123"
npm run seed:admin
Remove-Item Env:ADMIN_INITIAL_PASSWORD
```

Use a unique password, not a sample password. The seed script refuses to overwrite an existing username and marks the admin as requiring a password change.
5. Start the app: `npm run dev`.

## Vercel setup

Set the following for **Production** (and Preview/Development if needed):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SESSION_SECRET`
- `APP_ORIGIN` (exact production origin, without a trailing path)
- `CRON_SECRET`

The Supabase URL and service-role key must belong to the same project. The legacy key's JWT role must be `service_role`. The server client now fails with a clear startup error if it detects a different legacy JWT role. Vercel's Supabase integration may create additional variables; those are harmless, but they do not replace the exact names read by this code.

After changing environment variables, redeploy the production deployment. Environment changes do not alter an already-built deployment.

## Login and registration diagnostics

- Registration creates a `pending` player. An admin must approve the account before login succeeds.
- Login and registration now redirect back with safe, user-readable error messages instead of surfacing raw Zod or database exceptions as a generic Next.js 500 page.
- Server logs include the Supabase error code/message/details/hint for database failures. They never log passwords, password hashes, cookies, or API keys.
- If a database request returns 403, verify that migration `0003_server_role_permissions.sql` has been applied and that the Vercel `SUPABASE_SERVICE_ROLE_KEY` is the correct service-role key from the same project.
- Do not create public `SELECT` or `INSERT` policies on `players`. It contains password hashes. Browser roles are denied access to sensitive base tables; server operations use the service-role key.

## Auction settlement

The database `settle_expired_auctions()` function is designed to be idempotent and uses row locking. The included Vercel cron is only a once-per-minute fallback and **cannot** meet a 10-second auction close. If Supabase `pg_cron` is already running the settlement function every second, avoid configuring another duplicate high-frequency worker unless you intentionally want both. Confirm the job's run history and monitor failures.

The current `place_bid` procedure sets the expiry timestamp to 10 seconds after each accepted bid (3-second inactivity window followed by a 7-second closing countdown). The UI derives the timer from that database timestamp. Real-world timing still depends on scheduler latency; no hosted cron should be described as hard real-time.

## Available checks

```bash
npm run typecheck
npm test
npm run build
```

Run all three in a network-enabled environment after installing dependencies. A successful local build does not replace applying migrations to a staging Supabase project and testing real login, registration, approvals, concurrent bidding, and settlement.

## Security reminders

- Never commit `.env.local`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.
- Do not share secrets in screenshots or chat.
- Use a unique admin password and rotate it after initial setup.
- Keep database backups enabled.
- Add distributed rate limiting before opening public registration, bidding, or chat to an unrestricted audience.


## Gen 9 AG Pokémon pool import

Install dependencies, set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your local PowerShell session, then run:

```powershell
npm install
npm run import:pokemon       # dry run: prints count and tier distribution
npm run import:pokemon -- --apply  # upserts the pool into Supabase
```

The importer reads Pokémon Showdown's Gen 9 Dex and includes **only final-stage evolutions and single-stage Pokémon** (`evos.length === 0`). It filters out nonstandard/battle-only/Mega/Primal/Gigantamax entries, and calculates power as the sum of HP, Attack, Defense, Special Attack, Special Defense and Speed. The five tiers are quintile buckets over distinct BST values; identical BSTs always receive the same tier. Each entry receives two auto-generated factual clues (highest two base stats and designated ability), a type clue, and `hint_approved=true`. Review the preview before applying. The source package is Pokémon Showdown (`pokemon-showdown`, MIT-licensed); its data changes over time, so record the import date for the event.

## Public player profiles and chat

Apply `supabase/migrations/0004_public_players_and_chat.sql` after migrations 0001–0003. It creates server-only safe projections for the approved player directory and public rosters. Other players can see usernames, credits, roster species, types, power, tiers and purchase prices, but never held-item IDs or names. A signed-in approved player can open `/players` and `/players/<player-id>`.

The `/chat` page uses authenticated server routes, polls for new messages, respects `event_settings.chat_paused`, limits player messages to five per ten seconds and caps messages at 500 characters. Admin/system messages are visually distinguished.

After applying migration 0004 and running the importer with `--apply`, run `supabase/verify_pokemon_pool.sql` in the Supabase SQL Editor to verify the pool count, auction-ready count and tier distribution. Do not start the first auction until `ready_and_available` is at least 60.


## Live interface updates and admin controls

Apply migration `0005_realtime_and_admin_force_stop.sql` after migrations `0001`–`0004`. It creates a narrowly scoped, safe Realtime event table for auction updates; it does not publish raw auction, player, roster, held-item, or chat tables. Auction clients subscribe to the safe event table, with a low-frequency refresh as a fallback if Realtime disconnects. Chat uses authenticated server polling so unauthenticated visitors cannot read player chat. The authenticated app shell has a persistent left-side navigation rail and a real right-side chat panel on desktop; on smaller screens the chat becomes a responsive side drawer.

The admin control room includes **Force stop auction**. After confirmation, the server calls `admin_force_stop_auction`, which verifies the admin role, closes the active auction immediately, and invokes the same atomic settlement routine used by the scheduler. The highest valid bidder wins; an auction with no bids is marked skipped/unsold. The operation is recorded in the admin audit log.


## Final-evolution pool, roster sales, admin roster tools, and live quests

Apply `supabase/migrations/0006_final_evolution_sales_admin.sql` after migrations `0001`–`0005`. This migration fails closed by disabling the existing pool until it is refreshed. Then run the updated Showdown importer in dry-run mode and apply it:

```powershell
npm run import:pokemon
npm run import:pokemon -- --apply
```

The importer is safe after auctions have started: it preserves auctioned/removed flags and existing auction/roster records, enables only verified final-stage and single-stage species, and retires all earlier evolution stages from future auctions. Do not skip the importer after migration 0006, or the next-auction function will correctly refuse to start.

Players can sell any Pokémon in their own roster for 50% of its recorded purchase price (rounded down); held items are not refunded. Admins can add an available final-pool Pokémon to an approved player for 0 credits, subject to the six-slot limit, or delete any Pokémon from any player's roster without refund. Admin actions are audited. The Quest Board recalculates each approved player's current quest score, placement, top-three projected reward and leader comparison every five seconds while the page is visible.
