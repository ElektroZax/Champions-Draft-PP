# CobbleAsia Champion's Draft — Source Audit

Audit target: `cobbleasia-champions-draft(1).zip`  
Audit date: 2026-12-06  
Scope: inspect the supplied archive and implement safe, bounded corrections. This is not a production acceptance certificate.

## Findings in the supplied archive

### Critical correctness / security issues
- The player dashboard queried `pokemon_pool(name, hint_one, hint_two, power_tier)`, but the actual schema columns are `species_name` and `tier`. The query was inconsistent with the migration and also attempted to load private identity-bearing data into the player page.
- The raw `auctions` table contained `pokemon_id`. A permissive SELECT policy exposed raw auction rows to browser clients. A player-safe view is now added and direct SELECT on the raw table is revoked for `anon` and `authenticated`.
- The supplied app did not have an auction arena page, although it had a bid endpoint.
- The original event data model used two hints and did not model a single selected revealed type plus one approved hint as required by the follow-up specification.
- The original project had no quest evaluation engine or quest tests.
- The cron schedule was once per minute, which cannot meet the 3-second inactivity + 7-second closing timing.

### Incomplete modules found
- No Showdown legal-format catalogue importer or validator.
- No end-to-end quest snapshot/reward RPC.
- No complete player roster sale/item purchase workflow in the UI.
- No working player chat page / send endpoint.
- Admin dashboard only covered a small subset of the requested admin controls.
- No automated auction concurrency, authorization, hidden-identity, or integration tests.
- No distributed rate limiting.
- No successful dependency installation / production build could be established in this environment.

## Changes in this revision

1. Added `supabase/migrations/0002_public_auction_and_clues.sql`.
   - Adds `revealed_type`, `hint`, and `hint_approved` fields.
   - Adds `public_auction_state`, a constrained player-facing projection that hides species, exact power, second type, and Showdown ID until settlement.
   - Removes raw auction-table SELECT access for browser roles.
   - Updates `start_next_auction` to select only legal Pokémon with an approved non-empty hint and valid revealed type.
2. Added `/auction` player arena.
   - Shows auction number, round, tier, exactly one revealed type, one descriptive hint, current bid, bidder, credits, roster capacity and a timestamp-derived countdown.
   - Sends bids through the existing server-side bid API.
   - Polls the safe auction projection to recover after refresh/disconnection.
3. Added `/api/auction/state` to return only the safe projection.
4. Corrected the dashboard auction query to use the safe projection and actual schema names.
5. Added `lib/quests/engine.ts`, a pure scoring implementation for all ten quest metrics, competition-rank tie handling, and per-player 1,500-credit cap calculation.
6. Added unit tests for dual types, tie placement, reward cap and LOW-only underdog scoring.
7. Added `npm test` and `npm run typecheck` scripts.

## Status against the follow-up specification

| Area | Status |
|---|---|
| Existing source audit | Done for all files in supplied archive |
| Safe player-facing auction projection | Implemented in migration; migration not executed here |
| Single type + one hint model | Schema support added; admin hint-approval UI still missing |
| Auction arena UI | Initial functional UI added |
| Server-side bid validation | Existing RPC/API retained; not integration-tested |
| Exact timer display | Timestamp-based UI; server expiry still needs a sub-minute scheduler |
| Exactly-once settlement | Existing locking RPC retained; not database-tested |
| BST catalogue import | Not implemented |
| Showdown AG legality validation | Not implemented |
| Held-item UI and admin catalogue | Not implemented |
| Player sale UI | Not implemented |
| Ten quest score calculations | Pure engine implemented |
| Quest snapshot/reward persistence | Not implemented |
| Live leaderboard | Existing view/page only; further validation needed |
| Realtime chat | Not implemented |
| Full admin management | Not implemented |
| Distributed rate limiting | Not implemented |
| Automated unit tests | Added, not executed |
| Integration/concurrency/security tests | Not implemented |
| Production build | Not verified |

## Verification performed

- Inspected the ZIP file and all 54 entries.
- Read the original SQL migration, authentication/session code, server actions, API routes, dashboards, roster, admin page, package metadata and README.
- Attempted `npm install --no-audit --no-fund`; it timed out before dependencies were installed.
- Consequently, `npm test`, TypeScript checks, linting, migration execution and `next build` were not run. No passing result is claimed.

## Required next work before a live event

1. Install dependencies in a network-enabled environment and fix all compiler/build failures.
2. Add and execute the Showdown Gen 9 AG catalogue importer using the official Showdown data and validator.
3. Build the admin Pokémon/hint management interface and ensure all 60 auction entries have reviewed hints.
4. Implement the database-transactional quest snapshot/evaluation/reward procedure and wire the pure scoring logic to it.
5. Finish item purchase, Pokémon sale, player management, auction pause/resume/manual settlement and chat.
6. Add distributed rate limiting and security tests.
7. Configure an external scheduler/worker to call settlement frequently enough for the 10-second auction close. The included Vercel one-minute cron is only a fallback and does not meet the exact timing requirement.
8. Apply both migrations to a disposable Supabase project, run integration/concurrency tests, then deploy only after the acceptance suite passes.
