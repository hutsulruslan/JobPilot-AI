# Proposal

## Why

Everything in a browser is public: the Supabase address, the publishable key and the user's own access token. Anyone can take them from the developer tools and call the database API directly, past the UI and the MCP server. Row Level Security keeps other users' data safe, but some of JobPilot's rules hold only in the MCP server.

Tried on the local database as an ordinary signed-in user:

- inserting an analysis with invented evidence and 5 MB of text succeeds;
- inserting 1000 runs in one statement succeeds;
- calling `save_analysis` directly with a match that cites no evidence succeeds.

None of this reaches another user's data. On a public site with open registration it would let a stranger fill the free database, and it breaks the promise that every stored match has evidence.

## What Changes

- Signed-in users lose all direct write access to the four tables. The only way to write is through the three existing database functions.
- The functions run as a new role that can do only what they need. Row Level Security applies to that role too.
- The database itself checks the shape, size and evidence of an analysis, whoever calls it.
- After 20 runs in 24 hours a user cannot start another one, and the MCP tool tells the client to stop. Only a burst of simultaneous calls can exceed the limit.
- The tools, their inputs and their normal results stay the same.

Not included, because they belong to the public deployment in step 3: limits on registration, request rate limits, security headers and sign-in messages.

## Capabilities

### New Capabilities

- `data-access`: what a signed-in user can do with the database API directly, outside the UI and the MCP tools.

### Modified Capabilities

None. The rules of `mcp-access` and `vacancy-analysis` stay as they are and become harder to bypass.

## Impact

- **Database:** one migration with a role, changed permissions and changed functions.
- **Code:** `get_pending_vacancies` gets one new refusal.
- **Tests:** the isolation tests return to "no direct writes at all"; new tests call the functions directly with invalid data.
- **Docs:** the isolation section of `docs/architecture.md`. This change replaces decision 3 in the design of `add-mcp-server`.
