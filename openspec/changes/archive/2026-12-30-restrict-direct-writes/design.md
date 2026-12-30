# Design

## Context

See `proposal.md` for the motivation. Today the functions are `security invoker`, so users need write grants on the tables, and those grants also work without the functions. The role approach below was tried on the local database in a rolled-back transaction as the `postgres` role, which is not a superuser: the normal flow works, direct writes are refused, and the new role cannot change foreign rows.

## Goals / Non-Goals

**Goals:**

- One way to write, with the rules enforced where the data is.
- Row Level Security keeps working inside privileged code.

**Non-Goals:**

- Stopping users from calling the functions directly. They may, because the functions enforce the rules.
- Hiding the publishable key or the user's own token. Neither is a secret from that user.

## Decisions

### 1. Functions owned by a role without special powers

A new role `analysis_writer` cannot log in, is not a superuser and does not bypass RLS. It inherits from `authenticated`, so it reads through the same policies, and it alone gets the write grants and write policies. The three functions become `security definer` and belong to it.

*Alternatives:* the usual `security definer` owned by `postgres` is simpler, but that role bypasses RLS, so one forgotten filter would expose every user. Writing with the service role from the Next.js server would add a secret with full access to the deployment, which the project rules forbid.

### 2. The database repeats the shape rules

Zod stays, because it gives the model a precise error and counts the refusal. The database adds the same limits as a second gate for calls that skip the MCP server. Such calls get a plain error, not a helpful one.

The limits then exist in two places. A test sends the largest valid analysis through the MCP tool and one step over each limit directly to the database, so a mismatch fails.

*Alternative:* check only in the database and drop Zod. Then errors for the model would have to be written in SQL, and the tool would have no input schema to show.

### 3. Twenty runs in 24 hours

A run claims up to five vacancies, so 20 runs cover 100 a day, far above one scheduled run and a few manual ones. It also ends a loop in which a model keeps starting new runs. The limit is counted from the `runs` table; calls that arrive at the same moment do not see each other, so a burst can exceed it: 200 parallel calls after 19 runs gave 29. After that no run starts. A strict limit would make runs wait for each other, and a few extra rows do no harm.

*Alternative:* a rate limit on the endpoint. That comes with the deployment, and it does not cover direct calls to the database.

### 4. Functions stay in the `public` schema

They are meant to be called with a user's token. Every function keeps an empty `search_path`, takes the user from the token and never from an argument, and is not executable by visitors.

## Risks / Trade-offs

- [`security definer` is easy to get wrong in later functions] → A test checks every such function in the database: owner is `analysis_writer`, empty `search_path`, no access for visitors. A new function with the wrong owner fails CI.
- [The hosted Supabase may restrict roles differently from the local one] → Applying this migration to staging is an early check of step 3. If it fails there, stop and revisit decision 1.
- [A user can still call the functions directly with valid data] → The result is the same as through MCP: a valid analysis with real evidence, in their own account.

## Migration Plan

One new migration. The app keeps working with the old and the new permissions, because it writes only through the functions. To undo it, in this order: give the functions back to `postgres`, make them `security invoker`, move the policies and column grants back to `authenticated`, revoke everything from `analysis_writer` and drop the role. This keeps the run limit and the shape checks; to remove them too, restore the earlier function bodies.
