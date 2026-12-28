# Architecture

Last updated: 2026-12-28. Nothing here is implemented yet.

## Overview

One Next.js application and one Supabase project. The UI and the MCP server are two entrances to the same domain logic and database.

```text
User ──────────► JobPilot UI ──┐
                               ├──► domain logic ──► Supabase (RLS)
User's Claude ─► JobPilot MCP ─┘
```

The direction matters: Claude calls JobPilot. JobPilot never calls Claude, so it holds no AI credentials.

## Analysis run

```text
Trigger (Claude schedule, or the user asks Claude)
  → get_pending_vacancies   creates a run, claims a small batch
  → get_profile             returns confirmed facts with ids
  → Claude compares them
  → save_analysis           once per vacancy, validated and stored
  → the UI shows results and run state
```

Collection is separate because it needs no AI: ordinary code fetches vacancies, removes duplicates and stores them.

## MCP tools (prototype)

| Tool | Input | Effect |
| --- | --- | --- |
| `get_profile` | none | Returns the user's confirmed profile items |
| `get_pending_vacancies` | `limit` (max 5) | Creates a run, claims queued vacancies, returns them with `run_id` |
| `save_analysis` | `run_id`, `vacancy_id`, analysis | Validates and stores one result, marks the vacancy done |

The set is narrow on purpose. No tool deletes data, changes the profile, or contacts anyone.

`save_analysis` rejects a result when:

- it does not match the Zod schema;
- the vacancy is not currently claimed by that run;
- a match cites a profile item that does not exist or belongs to someone else.

Validation proves that the evidence exists, not that the reasoning is right. The user still reviews it.

## Repeated and interrupted runs

- A vacancy is `queued`, `analyzing`, `done` or `failed`.
- Claiming is atomic, so scheduled and manual runs never take the same vacancy.
- A claim expires. An interrupted vacancy returns to the queue, and becomes `failed` after repeated attempts.
- There is one current analysis per vacancy, so repeating a call cannot create duplicates.

## Data model (prototype)

| Table | Holds |
| --- | --- |
| `profile_items` | One confirmed fact per row: experience, project, skill, education, language |
| `vacancies` | Title, company, description, source, URL, status, claim and its expiry |
| `analyses` | Matches with evidence, gaps, uncertainties, recommendation |
| `runs` | Trigger, start and finish time, state, counts |

All four have an owner and RLS. Claude reports the trigger type itself, so treat it as informational.

## Access

- The UI uses Supabase Auth.
- The deployed MCP endpoint uses the Supabase OAuth 2.1 server. Tools run with the user's token, so RLS applies to them too.
- Local development may use a seeded test user's session. That path must not exist in a deployed build.
- The service role is not used by MCP tools.

## Prompt injection

A vacancy can contain text aimed at the agent. Defenses:

- narrow tools with no destructive or outbound actions;
- vacancy text returned in clearly marked data fields;
- server-side validation of everything written;
- setup guidance to disable unrelated connectors for the scheduled task, because JobPilot cannot limit tools it does not own.

This reduces the damage; it does not make injection impossible.

## Canva

JobPilot does not integrate with Canva. The user's Claude has both connectors: it reads approved edits from JobPilot, edits a copy in Canva, and saves the link back.

A manual test on 2026-12-28 with a one-page CV confirmed that copying, editing and PDF export keep the design and selectable text. It also showed that a longer line closed the gap to the next block without any warning from Canva. The agent must therefore compare block heights before and after an edit, and shorten the text if a block grew.

## Platform facts

Checked on 2026-12-28 against documentation, not yet in practice.

| Fact | Source |
| --- | --- |
| Claude cloud scheduled tasks need Pro or higher, can use connectors, and are in research preview | [Claude Code docs](https://code.claude.com/docs/en/routines) |
| Vercel Hobby cron runs once a day, at any point within the chosen hour | [Vercel docs](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| Supabase Free includes the OAuth server; projects pause after a week of inactivity | [Pricing](https://supabase.com/pricing), [OAuth server](https://supabase.com/docs/guides/auth/oauth-server) |
| Djinni serves a public RSS feed that can be filtered by technology | [Feed](https://djinni.co/jobs/rss/), fetched directly |
