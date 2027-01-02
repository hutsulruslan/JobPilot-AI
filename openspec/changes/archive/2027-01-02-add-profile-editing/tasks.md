# Tasks

## 1. Database

- [x] 1.1 Add a migration with `profile_writer`, its grants and policies, `save_profile_item` and `delete_profile_item`; `supabase db reset` succeeds, the advisors report no issues, the types are regenerated
- [x] 1.2 Extend `tests/writer-role.test.ts` to both roles: no special powers, exact writable columns, delete only on `profile_items` and only for `profile_writer`, each function owned by the role it belongs to, unfiltered updates and deletes reach only the user's rows
- [x] 1.3 Test the functions directly: add, edit, confirm, save without changes, delete, foreign and unknown id with the same answer, each limit and one step over it, periods, the 101st fact; direct table writes stay refused in `tests/rls.test.ts`
- [x] 1.4 Test with a real application token, first and renewed: every change is refused, only confirmed facts can be read, `get_profile` still works
- [x] 1.5 Set an earlier confirmation time for the facts in `supabase/data.sql`; existing tests pass
- [x] 1.6 Update the data model and isolation sections of `docs/architecture.md`; they match the spec

## 2. Profile pages

- [x] 2.1 Add reading, Zod rules and Server Actions in `src/lib/profile/`; a test sends the largest valid fact through Zod to the database and finds the same limits in both
- [x] 2.2 Move the header to `src/components/` and link results and profile; the existing browser tests pass
- [x] 2.3 Build the list with the unconfirmed group, the empty state and "Confirm"; browser tests cover them
- [x] 2.4 Build the form for adding and editing with messages at the fields; browser tests cover a new fact, an edit, each message, a failed save that keeps the input, and a fact deleted in another window
- [x] 2.5 Build the deletion dialog; browser tests cover deleting, cancelling, Esc and the returned focus
- [x] 2.6 Mark fields, dialog and profile as built in `docs/design-system.md`, and say that a toast was not needed; the document matches the pages

## 3. Evidence that changed

- [x] 3.1 Show the note on a cited fact that was edited after the run started; browser tests cover an edited, an unchanged but saved, and a deleted fact

## 4. Integration

- [x] 4.1 Check the profile pages with axe, in both color settings, at 360 px and by keyboard; no content security policy errors
- [x] 4.2 Walk through it locally as John: confirm GraphQL, add and edit a fact, delete one, and see that `get_profile` returns exactly the confirmed facts
- [x] 4.3 Lint, types, unit and browser tests pass, and CI is green on the pull request

## Workflow follow-up

- After the merge, check on staging that the profile works for both test users, and that a change with Claude's token is refused there as well.
- Archive the change.
