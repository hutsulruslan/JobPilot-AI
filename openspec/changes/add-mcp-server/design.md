# Design

## Context

See `proposal.md` for the motivation. What shapes the approach:

- All four tables are read-only for `authenticated`. RLS filters rows by `auth.uid()`, and the isolation tests rely on both facts.
- `src/proxy.ts` sends every request without a session cookie to `/login`. An MCP client needs a 401 instead.
- The next step adds OAuth and deployment. Local access must not need code that is dangerous there.

## Goals / Non-Goals

**Goals:**

- The same endpoint code runs locally and later on staging.
- Queue rules hold even when two runs overlap.

**Non-Goals:**

- OAuth discovery and scopes. The bearer check leaves room for them.
- Telling an interrupted run apart from a slow one before the claim expires.
- Judging whether an analysis is right. Validation proves only that the evidence exists.

## Decisions

### 1. Official SDK, stateless HTTP, inside the Next.js app

`@modelcontextprotocol/server` v2 provides a Fetch-style handler and a bearer check, so one route is enough. The server is created per request, because serverless functions keep no reliable memory.

*Alternatives:* `mcp-handler` adds a layer over the same SDK for things we do not use. A local stdio server would be simpler today and thrown away in the next step, because cloud schedules need HTTP.

### 2. A real user token everywhere, no development bypass

The endpoint always requires a Supabase access token, verifies it, and creates a database client with it, so RLS applies. Locally, `.mcp.json` names a `headersHelper` script that signs in as a seeded user and prints the header. Claude Code runs it on every connection and again after a 401, so expiry needs no handling.

The script refuses any Supabase URL that is not local. The password it uses is already public in `seed.sql`.

*Alternative:* let the endpoint pick a test user when running in development. `docs/architecture.md` allowed that, but a wrong flag would then open a deployed endpoint. This way there is nothing to switch off.

### 3. Database functions that run as the user

Claiming and saving each touch several rows and must succeed or fail as a whole, so each is one Postgres function: `claim_vacancies` and `save_analysis`. A third, `refuse_analysis`, counts refusals. Claiming uses `for update skip locked`.

Both are `security invoker`: RLS stays active inside them, and a forgotten filter cannot reach another user's rows. The price is that `authenticated` needs write grants, limited to:

| Table | Allowed |
| --- | --- |
| `runs` | insert `user_id`, `trigger`, `status`, `claimed_count`, `finished_at`; update `status`, `analyzed_count`, `failed_count`, `finished_at` |
| `vacancies` | update `status`, `claimed_by_run_id`, `claim_expires_at`, `attempts`, `refused_saves` |
| `analyses` | insert only |
| `profile_items` | nothing |

*Alternative:* `security definer` functions with no table grants. Then the functions would be the only way to write, but they would bypass RLS, and isolation would depend on filters written by hand. A user changing the state of their own rows is a much smaller problem than a leak between users.

### 4. Validate twice, for different reasons

Zod checks the shape at the edge and gives the model an error it can act on. The database function checks what only the database knows: the claim and the evidence, in the same transaction as the write. Text and list lengths are capped so one call cannot store unlimited data.

### 5. Recovery happens on the next claim

Expired claims are released at the start of `claim_vacancies`, not by a timer. Nothing else needs them earlier, and a timer would be one more thing to deploy. A vacancy gets three attempts.

*Trade-off:* until the next run, an interrupted run still looks active in the database. The results page can compare the expiry time.

### 6. Error loops have a limit on the server

A model with a working connection can keep correcting a refused call and spend the user's usage limit on it. JobPilot cannot stop the model, but it can stop rewarding the loop: `vacancies.refused_saves` counts refusals within a claim, and the third one marks the vacancy failed. Refusals are returned, not raised, because an exception would roll the counter back. Shape errors count too, so tools check their own input instead of leaving it to the SDK.

A run is therefore bounded: at most five vacancies with three refusals each. Internal errors cannot be counted reliably, because the database may be what failed. There the error text says to retry once and stop.

*Alternative:* only ask the model to stop. That is free, and it is also in the instructions, but a model may ignore it. Limits on turns or cost belong to the client and are set up with the scheduled task in step 5.

### 7. Results and errors are written for a model

- `get_profile` comes first in the workflow, so an empty profile stops the run before anything is claimed.
- `get_pending_vacancies` takes an extra `trigger` input (`manual` or `scheduled`, default `manual`), because only the client knows why it is running.
- Expected refusals are tool errors with a stable code and one next step, not protocol errors, which clients often hide from the model.
- There is no free-text summary field. It could contain claims without evidence.

## Risks / Trade-offs

- [The model follows an instruction hidden in a vacancy] → Marked fields and narrow tools limit the damage: the worst result is a wrong analysis of that user's vacancies. Step 5 tests this with a real model.
- [An explanation overstates its evidence] → The user sees the cited facts next to it. It cannot be validated by code.
- [`headersHelper` runs only in trusted folders and is specific to Claude Code] → Other local clients can send the token as a normal header.
- [Users can change the state of their own rows through the Data API] → Accepted in decision 3. Tests prove it stays limited to their own rows and the listed columns.

## Migration Plan

One new migration that only adds functions, grants and policies. Nothing is deployed yet. To undo it, drop the functions and policies and revoke the grants.
