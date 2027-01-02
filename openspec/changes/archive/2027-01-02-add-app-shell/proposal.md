# Proposal

## Why

The approved design "Thread" exists mostly on paper. The site has a plain header instead of the menu, the profile does not follow its mockup, and the evidence lines, which give the design its name, are missing. Every new page built now would have to be rebuilt later.

This part of the design needs no database change, so it can be built at the same time as the CV import.

## What Changes

- A side menu with icons replaces the header: Vacancies, Profile, Connections, Settings. On medium screens it shrinks to icons, on phones it becomes a bar at the bottom.
- The profile follows the mockup: confirmed facts in one card, unconfirmed ones in a card beside it, an icon for each kind.
- Connected applications move from under the vacancy list to a page of their own, which also says when Claude last asked for vacancies.
- On a wide enough screen, lines run from each requirement to the facts that prove it. A gap is a dashed box without a line.
- Short animations for pages, dialogs and the evidence lines.
- A settings page with theme (System, Light, Dark), motion (System, On, Off) and sign-out.

Not included, and still in milestone 3: Overview, a page with all runs, filters, the button that hides the vacancy list, the `Connect your AI` guide. The sign-in page gets its own mockups and change right after this one.

## Capabilities

### New Capabilities

- `app-navigation`: how a signed-in user moves between the parts of the site.
- `appearance`: theme and motion, and who decides about them.

### Modified Capabilities

- `analysis-results`: evidence is connected with lines where there is room.
- `profile`: confirmed and unconfirmed facts stand side by side where there is room.

## Impact

- **Code:** a shared layout for signed-in pages, new pages `/connections` and `/settings`, changes to the profile list and the vacancy page, more tokens in `src/app/globals.css`.
- **Database, MCP, dependencies:** none.
- **Privacy:** two cookies that hold only the chosen theme and motion.
- **Docs:** `docs/design-system.md` marks what is built.
