# Tasks

## 1. Foundation of the design

- [x] 1.1 Add `docs/design-system.md` from the approved draft, marking what exists and what is planned, with the list beside the vacancy moved to step 4; add the row for `src/components/` to `AGENTS.md`
- [x] 1.2 Add tokens for dark and light, Geist, the logo and the shared components; sign-in and approval pages use them, and all existing browser tests pass without weaker checks

## 2. List of vacancies

- [x] 2.1 Group the vacancies on the home page and show the counts for each; browser tests cover every group, the empty state, and that a second user's vacancies do not appear
- [x] 2.2 Show the latest run; tests cover running, stalled, completed, failed, empty and no run
- [x] 2.3 Add the shared layout with the list beside the vacancy; tests cover the first vacancy on the home page, the marked entry, the kept scroll position, a direct address, the back button, and separate views below 1000 pixels

## 3. One vacancy

- [x] 3.1 Add the page with recommendation, evidence, gaps and questions; tests cover cited facts, a fact that is no longer confirmed, one that no longer exists, and an analysis without matches
- [x] 3.2 Show the original text and the source link; tests cover markup, a script and a hidden comment shown as text, line breaks, long text, and Cyrillic
- [x] 3.3 Explain vacancies without an analysis; tests cover waiting, claimed and failed
- [x] 3.4 Answer unknown, malformed and foreign addresses the same way; a test compares the answers

## 4. Quality

- [x] 4.1 Show an error page with a retry when reading fails; a test proves that it does not look like an empty list and reveals no details
- [x] 4.2 Test all states with axe in both color settings, at 360, 999 and 1000 pixels without sideways scrolling, and with the keyboard alone
- [x] 4.3 Update `docs/architecture.md` and the plan, where step 4 still says "one plain page"

## 5. Release

- [ ] 5.1 CI is green on the pull request, and the check of staging passes after the deploy
- [ ] 5.2 **(maintainer)** Look at both pages on staging, on a computer and on a phone, in dark and light
