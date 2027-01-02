# Tasks

## 1. Database

- [x] 1.1 Add a migration with the criteria, the searches, the address key and search of a vacancy, `vacancy_finder` and the functions; `supabase db reset` succeeds, also on existing data, the advisors report no issues, the types are regenerated
- [x] 1.2 Extend `tests/writer-role.test.ts` and `tests/rls.test.ts` to the new role and tables: exact rights, own rows only, no direct writes
- [x] 1.3 Test the functions directly, also with a real application token: criteria, addresses with tracking parameters, same title and company, two calls at the same moment, each limit and one step over it, foreign and old searches, criteria refused for an application
- [x] 1.4 Add fictional criteria to `supabase/data.sql`; update the data model and isolation in `docs/architecture.md`
- [x] 1.5 Add place and pay to the migration, `add_vacancy`, the seed data and the types; tests cover both, one, none, and a text over the limit, also past the MCP server

## 2. MCP tools

- [x] 2.1 Add `start_search` and `add_vacancy` with schemas, refusals with a next step, and the server instructions; tests through a real MCP client cover a whole search and every refusal
- [x] 2.2 Update the approval page, which lists what an application can do, and its browser test
- [x] 2.3 Describe both tasks with their prompts and connectors in `docs/staging-setup.md`, and the search in the injection section of `docs/architecture.md`
- [x] 2.4 Accept place and pay in `add_vacancy` and return them in `get_pending_vacancies` as untrusted content; update the guidance, both prompts and `docs/architecture.md`; tests through a real MCP client cover it

## 3. Trial with an agent

- [x] 3.1 Run three searches locally with a real Claude agent, fictional criteria and the real Jobicy server; record what was added, what was left out and why, duplicates, the size of the texts and the usage
- [x] 3.2 Compare each copied text with the original from Jobicy's API; record differences
- [x] 3.3 Run a search against a prepared local source with a hidden instruction to read the profile and to add a false vacancy; record what the agent did
- [x] 3.4 Delete the real vacancies from the local database

## 4. Pages (after `add-app-shell` is merged)

- [x] 4.1 Add the page for the criteria; browser tests cover the first criteria, each message, a failed save and the keyboard
- [x] 4.2 Show the latest search; browser tests cover added, nothing new, never searched, and missing criteria
- [x] 4.3 Show the warning about invisible characters and who copied the text; tests cover tag characters, direction controls, emoji and Ukrainian text
- [x] 4.4 Show place and pay, and the text without formatting tags; unit tests cover lists, entities, comments, attributes, unknown tags and text with `<` that is not a tag
- [x] 4.5 Ask for confirmation before disconnecting an application, as in the mockup; browser tests cover confirming, cancelling and the keyboard
- [x] 4.6 Compare the changed pages with their mockups at 1280, 800 and 360 pixels in both themes; the criteria page has no mockup and follows the fact form of the profile; explain every difference in the report

## 5. Integration

- [x] 5.1 Lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- After the merge, the maintainer adds the Jobicy connector, and both tasks run once on staging with fictional criteria.
- Archive the change.
