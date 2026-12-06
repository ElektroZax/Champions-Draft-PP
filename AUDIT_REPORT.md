# CobbleAsia Champion's Draft — Revision Audit

Audit target: uploaded `cobbleasia-champions-draft-audited(1).zip` (39 archive entries)  
Revision date: 2026-12-06  
Scope: source review and bounded code/database changes. This report is not a production acceptance certificate.

## High-priority issues addressed

### Login and registration
- The original `loginAction` collapsed a Supabase query failure (including HTTP 403) into `Invalid username or password`. It now logs only safe Supabase error metadata (`code`, `message`, `details`, `hint`) and returns a distinct database error state.
- Registration and login previously allowed Zod exceptions and database failures to escape server actions as generic 500 responses. They now validate with `safeParse` and redirect to user-readable error messages.
- Duplicate usernames are handled separately (`23505`).
- Session creation failures are logged safely and return a distinct message.
- Passwords, hashes, session tokens, and API keys are never written to application logs.
- Password change now has server-side validation, current-password verification, and visible error states.
- Session signing now requires a dedicated `SESSION_SECRET` of at least 32 characters rather than silently reusing the service-role key.
- Session lookup handles the related player result whether the Supabase client returns a single object or array.

### Supabase server credentials and permissions
- The server client reads `SUPABASE_SERVICE_ROLE_KEY` only; it never falls back to an anon/publishable key.
- It accepts `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` for the URL.
- Legacy JWT keys are checked for the `role: service_role` claim at server startup. Recognised `sb_secret_` keys are accepted as opaque server keys.
- Added migration `0003_server_role_permissions.sql` to explicitly grant server-role table/sequence access and RPC execution, and to remove direct browser-role access to sensitive base tables.
- Browser roles retain access only to the safe `public_auction_state` and `leaderboard_view` projections.
- Added `supabase/verify_permissions.sql` so the database grants can be checked after migration.
- Sensitive SECURITY DEFINER RPCs are restricted to `service_role`; caller-supplied player/admin IDs must only come from authenticated server sessions.

### Other fixes
- Seed-admin now loads `.env.local`, checks the legacy service-role JWT claim, requires an explicitly supplied strong initial password, checks database lookup errors, and refuses to overwrite existing accounts.
- Removed the insecure sample admin password from `.env.example`.
- Dashboard roster count and displayed leaderboard position are now queried rather than hard-coded.
- Removed a dashboard link to `/chat`, which is not implemented in this archive.
- Removed the Vercel once-per-minute cron declaration; it is not suitable for the 10-second auction expiry. The existing Supabase `pg_cron` job can remain the settlement scheduler.
- Updated setup documentation with migration order and environment-variable requirements.

## Critical deployment instruction

The supplied database project must apply all three migrations in order:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_public_auction_and_clues.sql`
3. `supabase/migrations/0003_server_role_permissions.sql`

Migration 0003 is especially important for this revision's explicit server-role permissions. Do not add public policies to `players`; it contains password hashes.

After setting Vercel environment variables, redeploy. Confirm that:
- `NEXT_PUBLIC_SUPABASE_URL` points to the intended project.
- `SUPABASE_SERVICE_ROLE_KEY` is the legacy `service_role` key from that exact project (or a supported server secret).
- `SESSION_SECRET` is at least 32 random characters.
- `APP_ORIGIN` exactly matches the production origin.
- `CRON_SECRET` is set separately from `SESSION_SECRET`.

## Remaining incomplete functionality / limitations

The uploaded source is a foundation, not a complete event product. The following items remain incomplete and cannot be truthfully described as fixed by this revision:

- No official Showdown Gen 9 AG catalogue importer/validator or seeded catalogue dataset.
- No complete admin Pokémon/hint review and pool editor.
- No full admin player moderation, credit adjustment, roster edit, auction pause/resume/manual settlement controls.
- No completed held-item purchase UI or Pokémon sale UI, even though database functions exist.
- No chat page/send API, pause controls, retention, or rate limiting.
- No persistent quest snapshot/evaluation/reward RPC wired to the quest scoring engine.
- No distributed rate limiting for registration, bidding, or other public endpoints.
- No end-to-end or concurrency tests against a real Supabase database.
- The 10-second close still depends on a scheduler that runs frequently enough. Vercel Hobby cron cannot provide second-level scheduling; keep/verify the Supabase `pg_cron` job or use a persistent worker.
- Existing database functions and policies still require a full security review and staging test before a live event.

## Verification status

- Source archive extracted and reviewed.
- Targeted source and SQL changes written.
- Attempted `npm install --no-audit --no-fund` twice; both attempts timed out in this environment before dependencies were installed.
- Therefore `npm test`, `npm run typecheck`, and `npm run build` could not be run. No successful build or live Supabase integration test is claimed.
- Migrations were not executed against the user's Supabase project from this environment.

## Recommended acceptance sequence

1. Apply migration 0003 to the same Supabase project used by Vercel.
2. Run `supabase/verify_permissions.sql`; confirm `service_role_can_read_players`, `service_role_can_insert_players`, and `service_role_can_create_sessions` are true, while anon/authenticated cannot read players and anon cannot call the bid RPC.
3. Verify Vercel Production environment variables and redeploy.
4. Run `npm install`, `npm run typecheck`, `npm test`, and `npm run build` in a network-enabled local environment.
5. Test registration, admin seeding/login, password change, approval, player login, bid concurrency, settlement, and roster integrity in a disposable Supabase project before using production data.
