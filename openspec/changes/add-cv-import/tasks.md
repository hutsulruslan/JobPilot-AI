# Tasks

## 1. Database

- [ ] 1.1 Add a migration with the shared rules, `profile_proposer`, `propose_profile_items` and the function that discards unconfirmed facts; `supabase db reset` succeeds, the advisors report no issues, the types are regenerated, and the existing profile tests pass unchanged
- [ ] 1.2 Extend `tests/writer-role.test.ts` to the third role: insert only, no permission for `confirmed_at`, no update, no delete, own rows only
- [ ] 1.3 Test the functions directly, also with a real application token: valid groups, one wrong fact, duplicates, both limits and one step over them, discarding shown, foreign, confirmed and newer facts
- [ ] 1.4 Update the isolation section of `docs/architecture.md`; it matches the spec

## 2. MCP tool

- [ ] 2.1 Add `propose_profile_items` with its schema, errors that name the position, and the server instructions; tests through a real MCP client cover success, correction, repetition, limits, and that `get_profile` and `save_analysis` do not accept a proposal
- [ ] 2.2 Say on the approval page that an application can propose facts that the user must confirm; the browser test of the connection checks it
- [ ] 2.3 Update the tools and the injection section in `docs/architecture.md`, and the tool permissions in `docs/staging-setup.md`; they match the tool

## 3. Trial with an agent

- [ ] 3.1 Import a fictional CV three times and a Ukrainian one once with a real Claude agent; record invented, missing and reworded facts in the report
- [ ] 3.2 Run an analysis with a vacancy that asks the assistant to add a skill; record whether it tried, and check that nothing became evidence

## 4. Profile page (after `add-app-shell` is merged)

- [ ] 4.1 Add the explanation of the import and the button that discards all unconfirmed facts with its second step; browser tests cover the empty profile, discarding, cancelling, and facts that arrived in between

## 5. Integration

- [ ] 5.1 Lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- After the merge, import the fictional CV once on staging.
- Archive the change.
