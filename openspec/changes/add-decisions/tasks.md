# Tasks

## 1. Mockups (main session, before the code)

- [x] 1.1 Add to the screens: the decision on the page of a vacancy in all states, the new groups of the list, the form for adding a vacancy, and the request for a new analysis, each on a wide and a narrow screen; the maintainer approves them

## 2. Database

- [ ] 2.1 Add a migration with the columns, `vacancy_keeper` and its functions, and the changed `start_search`, `add_vacancy`, `claim_vacancies` and `save_analysis`; `supabase db reset` succeeds, also on existing data, the advisors report no issues, the types are regenerated
- [ ] 2.2 Test the exact rights of all roles in `tests/writer-role.test.ts`, and that a token of an application, also a renewed one, is refused by every new function
- [ ] 2.3 Test the functions directly: each decision, changing and taking back, limits and one step over them, foreign vacancies, known vacancies with and without a company, a declined one after 90 days, claims around a decision, a new analysis that is saved, repeated and failed

## 3. MCP

- [ ] 3.1 Return decisions from `start_search` and update the guidance and the search prompt; tests through a real MCP client cover decisions, none, and that reasons are not mixed with text from strangers

## 4. Pages

- [ ] 4.1 Show and change the decision, with the reason; browser tests cover each decision, taking back, a failed save and the keyboard
- [ ] 4.2 Sort the list by decisions; browser tests cover moving, closed groups, an open vacancy in a closed group, and everything decided
- [ ] 4.3 Add the form for a vacancy; browser tests cover the first vacancy, each message, a known vacancy and a failed save
- [ ] 4.4 Offer a new analysis and show that it is planned or failed; browser tests cover every state
- [ ] 4.5 Compare the pages with the mockups at 1280, 800 and 360 pixels in both themes, and explain every difference

## 5. Trial with an agent

- [ ] 5.1 With fictional criteria, run a search after several decisions with reasons and one without them; record whether the choice changed for the stated reasons and whether a reason was sent to a source
- [ ] 5.2 Run an analysis that replaces an old one; delete the real vacancies afterwards

## 6. Integration

- [ ] 6.1 Update `docs/architecture.md` and `docs/design-system.md`; lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- Decide about the vacancies on staging and run one search there.
- Archive the change.
