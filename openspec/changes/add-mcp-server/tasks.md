# Tasks

## 1. Database

- [x] 1.1 Add a migration with `claim_vacancies`, `save_analysis`, `refuse_analysis`, column-level grants and write policies; `supabase db reset` succeeds, `supabase db advisors` reports no issues, and the generated types are updated
- [x] 1.2 Update `tests/rls.test.ts` for the new permissions; tests prove that a user cannot write to other users' rows, to columns outside the list in `design.md`, or to `profile_items`
- [x] 1.3 Add tests for claiming: limit, order, empty queue, two overlapping claims, everything already claimed, expiry, third expiry; all pass and leave the seed data unchanged
- [x] 1.4 Add tests for saving: evidence that is unknown, unconfirmed or foreign, lost claim, late save, repeated save, third refusal, run completion and counts; all pass

## 2. MCP endpoint

- [x] 2.1 Add the route with token verification and exclude it from the login redirect; tests cover a missing, forged and expired token and a cookie-only request, and all receive 401
- [x] 2.2 Add the three tools, their input schemas and the server instructions in `src/lib/mcp/`; a test with a real MCP client lists exactly three tools and completes a full run as both seeded users
- [x] 2.3 Return model-readable errors; tests check the code and next step of each refusal and that an internal failure exposes no details
- [x] 2.4 Update `docs/architecture.md` where the tools, access and permissions changed; its statements match the specs

## 3. Local connection

- [x] 3.1 Add the token script and `.mcp.json`; the script prints a working header for local Supabase and refuses a non-local URL
- [x] 3.2 Document the connection in `README.md`; the listed steps work from a clean checkout

## 4. Integration checks

- [ ] 4.1 Run the new tests in CI; the pull request is green
- [x] 4.2 Call all three tools from Claude Code on the seeded data; one vacancy is analyzed and stored with valid evidence
