# Proposal

## Why

Typing a whole career into a form takes an hour, and most users already have a CV. JobPilot makes no AI calls, but the user's own Claude can read the file and turn it into facts.

It is also the first time that an agent writes something the user's evidence may later rest on, so the way it writes must not be able to make anything true by itself.

## What Changes

- A new MCP tool, `propose_profile_items`. Claude reads a CV that the user gives it in a conversation and proposes facts. JobPilot never receives the file.
- Proposed facts are stored as unconfirmed. They appear on the profile page, and the user confirms, edits or deletes each one, as today.
- The user can delete all unconfirmed facts at once, for an import that went wrong.
- A fact that is already in the profile is not added again, so repeating an import is safe.
- At most 50 unconfirmed facts can wait. Then the tool tells Claude to ask the user to review them first.
- The approval page and the setup guide say that Claude can now propose facts.

Not included: uploading a CV to JobPilot, changing or deleting existing facts through Claude, confirming several facts with one click, and storing where a fact came from.

## Capabilities

### New Capabilities

- `profile-import`: how an assistant proposes facts and what the user decides.

### Modified Capabilities

- `mcp-access`: one more tool, and guidance for importing.
- `data-access`: a connected application may add unconfirmed facts, and still nothing else.

## Impact

- **Database:** one migration with a third narrow role, a function to propose, a function to delete all unconfirmed facts, and shared rules for the shape of a fact.
- **MCP:** one new tool and a longer server instruction. The analysis tools stay the same. Users who are already connected get the tool without connecting again, but Claude asks before its first use.
- **Code:** text on the approval page; a hint and one button on the profile page, added after `add-app-shell` is merged.
- **Docs:** tools, isolation and injection in `docs/architecture.md`, tool permissions in `docs/staging-setup.md`.
