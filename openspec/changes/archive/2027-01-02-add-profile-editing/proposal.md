# Proposal

## Why

Every analysis rests on the user's confirmed facts, but today facts can only be written straight into the database. Without a way to manage them on the site, nobody can use JobPilot with their own career, and a CV import would have nowhere to put its proposals.

Facts are also what makes a match believable. An assistant that could change them could prove anything, so the way to edit facts has to be closed to assistants from the start.

## What Changes

- A profile page lists the user's facts by kind, with unconfirmed ones first.
- The user can add, edit, confirm and delete facts there. Saving a fact confirms it, because the user has just stated it.
- Only the signed-in website can change facts. An assistant's token is refused, even when it calls the database directly.
- An assistant's token reads confirmed facts only, also past the MCP tools.
- An analysis that cites a fact which was edited later says so, because its explanation was written about the old text.
- The results pages get a link to the profile, and the profile a link back.

Not included:

- importing a CV, and any way for Claude to propose facts (step 2);
- analyzing a vacancy again after the profile changed (step 3);
- the full navigation (milestone 3);
- turning a confirmed fact back into an unconfirmed one. Deleting it has the same effect on new analyses.

## Capabilities

### New Capabilities

- `profile`: how a user sees and manages the facts that serve as evidence.

### Modified Capabilities

- `data-access`: some privileged code may now change and delete the user's own facts, and it refuses connected applications. These cannot read unconfirmed facts either. The code behind analyses still may not.
- `analysis-results`: evidence that was edited after the run is marked.

## Impact

- **Database:** one migration with two functions and a role that can change facts and nothing else. No new table or column.
- **Code:** new pages under `/profile`, a header shared with the results pages, one more piece of data on the vacancy page.
- **MCP:** no tool changes. `get_profile` returns confirmed facts as before.
- **Dependencies:** none.
- **Docs:** data model and isolation in `docs/architecture.md`, built parts in `docs/design-system.md`.
