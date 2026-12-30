# Proposal

## Why

JobPilot can store a profile and vacancies, but nothing can analyze them yet. The product depends on the user's own Claude doing that work, so Claude needs a narrow, safe way to read the data and return results.

## What Changes

- Add an MCP endpoint to the Next.js app. It accepts only requests from a signed-in user.
- Add three tools:
  - `get_profile` returns the user's confirmed facts with their ids.
  - `get_pending_vacancies` starts a run and claims up to five queued vacancies.
  - `save_analysis` validates and stores the result for one claimed vacancy.
- Give signed-in users the smallest write permissions these tools need. Until now all four tables were read-only.
- Connect Claude Code in this repository to the local endpoint as a fictional seeded user.

Not included: OAuth, deployment and schedules (step 3), a results page (step 4), and any tool that deletes data, edits the profile or contacts anyone.

## Capabilities

### New Capabilities

- `mcp-access`: who may call JobPilot over MCP, what the connection exposes, and how it reports problems.
- `vacancy-analysis`: how vacancies are claimed, analyzed against confirmed facts, saved, and recovered after an interrupted run.

### Modified Capabilities

None. There are no specs yet.

## Impact

- **Code:** a new API route and `src/lib/mcp/`. The session proxy must stop redirecting this route to the login page.
- **Database:** one migration with three functions, a counter of refused saves, column-level grants and write policies.
- **Tests:** the isolation tests change, because some writes to the user's own rows become possible.
- **Dependencies:** `@modelcontextprotocol/server` and `zod`; `@modelcontextprotocol/client` for tests.
- **Developer setup:** `.mcp.json` and a script that supplies a local token.
- **Docs:** `docs/architecture.md` describes the tools and changes with them.
