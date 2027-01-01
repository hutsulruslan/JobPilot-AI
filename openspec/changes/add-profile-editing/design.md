# Design

## Context

See `proposal.md` for the motivation. Three facts about the current state shape the approach:

- Signed-in users cannot write to any table. All writing goes through `security definer` functions of the role `analysis_writer`, which by specification may not touch `profile_items`.
- Claude's token is a full session for data: with it, someone can call any database function that `authenticated` may execute, also past the MCP tools.
- Supabase adds the claim `client_id` to a token issued to an application. Checked on the local Auth service on 2027-01-01: it is present in the first and in a renewed token, and absent from a website session. [Supabase documents it](https://supabase.com/docs/guides/auth/oauth-server/token-security) for exactly this purpose.

## Goals / Non-Goals

**Goals:**

- The rule "only the user changes facts" holds in the database, not only in the list of MCP tools.
- The code behind analyses keeps its narrow permissions.

**Non-Goals:**

- Protecting against someone who holds the user's website session. That session is the user.
- A history of changes to a fact.

## Decisions

### 1. A second role, `profile_writer`

It is built like `analysis_writer` (no login, no RLS bypass, reads as `authenticated`) and may insert, update and delete `profile_items`, and nothing else. It owns the two new functions.

*Alternative:* give `analysis_writer` these rights. One role less, but then a mistake in `save_analysis`, the function that handles text influenced by vacancies, could change the evidence it is checked against.

### 2. The write policies refuse application tokens

The policies for `profile_writer` require that the row belongs to the user and that the token has no `client_id`. The functions also check it first, so that the caller gets a clear refusal instead of "not found". If a later function forgets the check, the policy still holds.

*Alternative:* rely on the absence of an MCP tool. That protects against the model, but not against someone who has the token.

The policy for reading hides unconfirmed facts from such a token, so that the sentence on the profile page is true and not only a property of `get_profile`.

In step 2 Claude will propose facts. That needs its own function, which can only add unconfirmed ones. This change does not prepare it.

### 3. Two functions: save and delete

`save_profile_item` takes an optional id and the whole content. Without an id it adds, with one it replaces. Both confirm. The "Confirm" button sends the content that the page shows, so the user confirms what they saw and not what the row holds by then. `delete_profile_item` takes an id.

Two windows that edit the same fact overwrite each other, and the last one wins. For one person's profile that is acceptable.

*Alternative:* a separate confirm function that takes only the id. It could confirm text that the user has never seen.

### 4. `confirmed_at` tells whether evidence has changed

Saving sets `confirmed_at` to now only if the content differs or the fact was unconfirmed. A cited fact was confirmed before its run read it, so a `confirmed_at` later than the start of that run means it was edited since. The vacancy page compares the two and needs no new column.

*Alternatives:* copying the cited text into each analysis would show the exact old wording, but stores the user's facts twice and makes deletion incomplete. Saying nothing would let an old explanation stand beside a new fact as if it had been written about it.

### 5. Pages with addresses, and one dialog

`/profile` is the list, `/profile/new` and `/profile/[id]` hold the same form. They are Server Components with Server Actions, like the rest of the site, so "back", reload and direct links work. After saving, the user returns to the list at that fact. Deleting opens a native `<dialog>`, which handles focus and Esc by itself.

*Alternative:* editing in place in the list. Faster for many small changes, but needs client state for every row and a rule for unsaved input. A toast is not needed either: the saved fact itself is the confirmation.

### 6. Rules in Zod and in SQL

Zod produces the message for each field, SQL is the gate that cannot be skipped. This is the same split as for analyses, with the same kind of test that keeps both in step. The limits apply to new writes, not as table constraints, so the migration cannot fail on existing rows.

The form asks for months, because nobody remembers the day. The start is stored as the first day of its month and the end as the last. Browsers without a month picker show a text field, so the form names the format `YYYY-MM`.

## Risks / Trade-offs

- [The `client_id` claim could disappear in a later Auth version] → A test gets a real application token from Auth, also a renewed one, and expects the refusal. It fails in CI when the claim is gone. CI covers the local version only, so the check is also done once on staging.
- [Local Claude Code signs in as the user, without `client_id`] → It is a developer setup with fictional data, and no MCP tool changes facts.
- [A profile at its limits is about 200 KB, a lot for one `get_profile` answer] → Normal profiles are far smaller. Lower the limits if real use shows a problem.
- [The prepared data confirms its facts after the prepared run, so its one finished analysis would show the new note] → The seed file sets an earlier time. Staging already holds these rows, so the maintainer either accepts the note there or corrects the rows once.
- [Deleting a fact during a run makes Claude's save fail] → Already handled: the refusal names the missing id, and Claude can correct the call.

## Migration Plan

One new migration: role, grants, policies, two functions. The previous version of the code does not use them, so the order of database and code does not matter. To undo it, drop the functions, the policies and the role. Facts stay as they are.
