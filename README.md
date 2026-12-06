# CobbleAsia Champion's Draft

Next.js + TypeScript + Tailwind + Supabase foundation for the CobbleAsia Pokémon auction event.

## Important implementation status

This repository is a working foundation, not yet a production-complete delivery of every requirement in the master specification. Implemented here: dark responsive event landing page, username/password registration and login, hashed credentials, opaque HTTP-only session cookie, first-login password-change flow, role guards, database schema, server-side admin approval/start-auction RPCs, transactional bid and settlement RPCs, item-purchase and Pokémon-sale RPCs, leaderboard view, basic admin operations, roster display, and Poképaste text export.

Still required before production/event use: finish all admin management workflows (approve/reject/kick/restore, credits, roster edits, auction pause/resume/manual close and pool editor), build interactive bidding UI and realtime subscriptions, exact 3s idle + 7s countdown presentation and sub-minute autonomous settlement infrastructure, full ten-quest evaluation/reward-cap/tie engine and seeded definitions, legal Gen 9 AG catalogue import using the actual Showdown validator, held-item management UI, chat send/pause/retention UI and rate limiting, complete audit coverage, security hardening/RLS policy review, and automated integration/concurrency tests. Do not run a live event until these are completed and tested.

## Prerequisites

- Node.js 20+
- Supabase project with PostgreSQL
- Vercel project for hosting
- For exact auction close timing: a persistent worker or scheduler capable of invoking the settlement endpoint at sub-minute intervals. Vercel Cron is configured here at one-minute intervals as a fallback, so it may settle up to roughly one minute late. It does not satisfy the exact 7-second close requirement by itself.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in Supabase URL, anon key, service-role key, APP_ORIGIN, CRON_SECRET and SESSION_SECRET.
3. Apply `supabase/migrations/0001_schema.sql` in the Supabase SQL editor or with Supabase CLI migrations.
4. Seed the initial admin: `ADMIN_INITIAL_PASSWORD=... npm run seed:admin`. The default requested password is `atom173`; set it only in the local shell/secret manager, never commit it. The seed marks the admin as requiring a password change.
5. `npm run dev`

## Vercel

Import the repository, set all environment variables from `.env.example` plus `SESSION_SECRET`, deploy, and set `APP_ORIGIN` to the production origin. The `vercel.json` cron requires a Vercel plan that supports the configured cron schedule. For reliable 10-second auction expiry, configure an external scheduler/worker to call `GET /api/cron/settle` with `Authorization: Bearer $CRON_SECRET` frequently (ideally every second). The endpoint is idempotent because settlement locks auction rows and changes status atomically.

## Security notes

- Never expose `SUPABASE_SERVICE_ROLE_KEY` to client code.
- All sensitive writes must use authenticated server actions and SECURITY DEFINER RPCs; keep the service role only in server runtime.
- Review and tighten every RLS policy before launch. This foundation uses server-side service-role access for privileged operations; browser clients should not receive write access to economy tables.
- Configure Supabase backups/PITR appropriate to event value and export periodic database backups.
- Add distributed rate limiting (for example Upstash Redis) before public registration/chat/bidding.

## Database and auction semantics

`place_bid` locks the player and auction rows, checks eligibility, credits, roster capacity and bid increment, and updates `closes_at` to 10 seconds after the latest valid bid (3 seconds inactivity + 7 seconds closing window). `settle_expired_auctions` locks expired active auctions with `SKIP LOCKED`, applies debit/roster/transaction/reveal in one transaction, and marks no-bid auctions skipped. A unique partial index prevents more than one active/paused auction.

The quest and Showdown catalogue tables are present, but catalogue data and the quest evaluator must be imported/implemented before the event.


## Audit update (2026-12-06)

The follow-up specification was compared against the supplied source archive. The existing archive is a partial foundation, not a complete implementation. In particular, it does not contain a quest evaluator, Showdown catalogue importer, functioning chat page, full admin controls, or automated business-logic tests.

Changes in this revision:
- Added migration `0002_public_auction_and_clues.sql` with a player-safe auction view. It exposes exactly one approved type clue and one approved descriptive hint while hiding species, exact BST/power, second type and Showdown identifier until the auction is settled.
- Added `/auction` with bid controls, current bid, bidder, credits, timer display and result reveal.
- Added `/api/auction/state`, which returns only the safe auction projection.
- Updated the dashboard to use the safe view instead of attempting to select private Pokémon identity fields.
- Updated the auction-start RPC to require a non-empty approved hint and a valid selected type clue.

Important caveats:
- The current `0001_schema.sql` is the original schema and still contains legacy two-hint fields. Migration 0002 adds the one-hint event fields and the safe player projection; apply migrations in order.
- Existing `place_bid` sets `closes_at = now() + 10 seconds`, representing 3 seconds of inactivity plus 7 seconds of closing countdown. The UI labels the first three seconds as inactivity and the remaining seven as closing.
- The existing Vercel cron runs at one-minute granularity. That cannot satisfy exact autonomous 10-second expiry. Use an external scheduler/worker that calls the protected settlement endpoint at least once per second, or move settlement to a persistent worker. The database function remains idempotent.
- The browser subscribes to auction row changes and also refreshes state every four seconds as a recovery fallback. The countdown itself is derived from the database timestamp.
- The application is still not production complete. Quest evaluation, legal Showdown catalogue ingestion/validation, held-item purchase UI, full admin management, chat, distributed rate limiting, and automated concurrency/security integration tests remain outstanding.
