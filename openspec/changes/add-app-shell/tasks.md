# Tasks

## 1. Shell

- [ ] 1.1 Move the signed-in pages into one group with a shared layout and the menu in its three forms; existing browser tests pass, and new ones cover the marked entry, 360 px, medium width, the skip link, and the menu on "not found" and error pages
- [ ] 1.2 Add `/connections` with the applications and the latest run, and remove them from under the vacancy list; browser tests cover connected, not connected, failed, and disconnecting

## 2. Appearance

- [ ] 2.1 Add `/settings` with theme, motion and sign-out, stored in cookies; browser tests cover each choice against the opposite device setting, the first paint after a reload, and a cookie with foreign text
- [ ] 2.2 Add the motion tokens and the rule that switches everything off; a browser test finds no running animation with Off on every page

## 3. Profile

- [ ] 3.1 Lay out the list, the form and the deletion step as in the approved mockup; the existing profile tests pass, and screenshots stand beside the mockup in the report

## 4. Evidence lines

- [ ] 4.1 Show matches and facts in two columns with lines, and the list inside each match where there is no room; browser tests cover a shared fact, a gap, edited and deleted facts, focus, a resize, and the text for screen readers

## 5. Integration

- [ ] 5.1 Update `docs/design-system.md` and the page section of `docs/architecture.md`; they match the site
- [ ] 5.2 Check all pages with axe in both themes, with motion on and off, at 360, 800 and 1280 px and by keyboard; no content security policy errors
- [ ] 5.3 Lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- Show the maintainer the finished pages beside the mockups before the merge.
- Archive the change.
