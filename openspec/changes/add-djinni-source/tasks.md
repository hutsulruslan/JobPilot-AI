# Tasks

## 1. Database

- [x] 1.1 Add a migration: optional company, the counter of source calls with its function, the new `add_vacancy`; `supabase db reset` succeeds, also on existing data, the advisors report no issues, the types are regenerated
- [x] 1.2 Test the functions directly: no company, same title without a company, the limit and one call over it, foreign and old searches; `tests/writer-role.test.ts` has the exact rights

## 2. Reading the feed

- [x] 2.1 Add the reader in `src/lib/djinni/`; unit tests with a fictional feed cover all fields, entities, hidden instructions, an unknown shape, an ignored filter, and an answer that is too large or too slow
- [x] 2.2 Test that only the fixed address is requested: redirects, other hosts, and words that contain `&`, `/`, `#` or `@`

## 3. MCP tools

- [x] 3.1 Add `search_djinni` and `read_djinni_vacancy`, and take title and text from the feed in `add_vacancy`; tests through a real MCP client cover a whole search and every refusal
- [x] 3.2 Update the server instructions, the approval page, both prompts in `docs/staging-setup.md`, and `docs/architecture.md`

## 4. Pages

- [x] 4.1 Show a missing company in the list and on the page, and who copied the text; browser tests cover both

## 5. Trial with an agent

- [ ] 5.1 Run two searches locally with a real Claude agent, fictional criteria, Djinni and Jobicy; record what was added and left out from each source, the number of requests and the usage
- [ ] 5.2 Compare the stored texts with the feed; they are identical
- [ ] 5.3 Delete the real vacancies from the local database

## 6. Integration

- [ ] 6.1 Lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- Run the search task once on staging with fictional criteria.
- Ask Djinni about storing full texts before JobPilot opens to other users.
- Archive the change.
