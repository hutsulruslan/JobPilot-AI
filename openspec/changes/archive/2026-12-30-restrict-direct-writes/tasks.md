# Tasks

## 1. Database permissions

- [x] 1.1 Add a migration that creates `analysis_writer`, moves the write grants and policies to it, removes them from `authenticated` and changes the owner of the functions; `supabase db reset` succeeds, advisors report no issues, and the existing run tests pass
- [x] 1.2 Update `tests/rls.test.ts`: every direct write to all four tables is refused, also for the user's own rows
- [x] 1.3 Add a test for the role and the functions: no login, no superuser, no RLS bypass, no delete, no write to `profile_items`, correct owner, empty `search_path`, no access for visitors, and no foreign rows changed by an unfiltered update

## 2. Rules in the database

- [x] 2.1 Check shape, lengths, list sizes and evidence in `save_analysis`; tests call it directly with a match without evidence, unknown fields and one step over each limit, and nothing is stored
- [x] 2.2 Test that the largest analysis the MCP tool accepts is also accepted by the database

## 3. Run limit

- [x] 3.1 Limit runs to 20 in 24 hours in `claim_vacancies`; tests cover the 20th and 21st run, runs older than 24 hours, and saving while the limit is reached
- [x] 3.2 Return a refusal from `get_pending_vacancies` that says to stop and when to try again; a test through the MCP client checks it

## 4. Documentation and integration

- [x] 4.1 Update the isolation section and the tool rules in `docs/architecture.md`; they match the spec
- [x] 4.2 Repeat the three attempts from `proposal.md` against the local API as a signed-in user; all are refused
- [x] 4.3 CI is green on the pull request
