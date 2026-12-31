# Design

## Context

See `proposal.md` for the motivation. The visual design "Thread" was approved by the maintainer on 2026-12-30; its draft becomes `docs/design-system.md`. The data is complete: analyses, runs and vacancies already hold everything these pages show, and RLS already limits reading to the owner.

## Goals / Non-Goals

**Goals:**

- A user can check every claim of the analysis without leaving the page.
- Vacancy text, which strangers write, cannot act on the page.

**Non-Goals:**

- Changing data from these pages.
- Updating them live. A reload is enough for one run a day.

## Decisions

### 1. One screen with two addresses

The list is on `/` and a vacancy on `/vacancies/[id]`. Both share a layout that holds the latest run and the list, so the list keeps its place when another vacancy opens. Links and the back button work without extra code.

- From 1000 pixels of width, the list stands beside the vacancy. `/` shows the first vacancy of the list.
- Below 1000 pixels, `/` shows the run and the list, and `/vacancies/[id]` shows the vacancy with a link back.

The server cannot know the width, so `/` always contains the first vacancy, and CSS hides it on a narrow screen. The price is one extra vacancy in that response.

The plan says "one plain page". The maintainer chose this screen on 2026-12-31, because separate pages would be rebuilt in milestone 3. The menu, filters and the button that hides the list stay there.

*Alternatives:* two separate pages are less work now, but not later. One long page is hard to read with six full texts.

### 2. Rendered on the server, almost no client code

The layout and both pages are Server Components that read with the user's session. Opening the rest of a long text uses the browser's own `<details>`. The client code is the time (decision 5), the existing forms, and one small component that reads the address: a shared layout is not told which vacancy is open, and the list has to mark it.

### 3. Only what these pages use from the design

Tokens, Geist, the logo and components that at least one of these pages needs. A component moves to `src/components/` when two routes use it; otherwise it stays beside its page. The full design system is described in the document, not built in advance.

*Alternative:* build all components now. They would be written without a page that proves they fit.

### 4. Geist through `next/font/google`

Next.js downloads the font while building and serves it from our own address, so the content security policy stays as it is and visitors do not contact Google. It covers Cyrillic, which vacancies need.

*Alternative:* the `geist` package adds 8 MB for the same files. The price of our choice is that a build needs the network, which CI and Vercel have.

### 5. Times in the user's time zone

The server does not know the time zone. It renders the time in UTC and says so; a small client component then shows the local time. Without JavaScript the UTC time stays, which is correct as well.

### 6. "Stalled" is derived, not stored

An interrupted run stays `running` until the next one releases its claims. The page calls it stalled when no claim of that run is still valid. Storing this state would need a job that watches the clock.

### 7. Evidence is looked up, not copied

An analysis stores ids of profile items. The page reads the items and marks an id without a confirmed item as no longer available. Copying the facts into the analysis would keep old text, but would also keep facts that the user deleted.

### 8. Accessibility is tested automatically

The browser tests run axe on every state in both color settings. It finds missing names and weak contrast, but not everything, so the maintainer also looks at the pages.

## Risks / Trade-offs

- [A list without pages returns at most 1000 vacancies] → Far more than the prototype holds. Paging comes with filters in milestone 3; the code marks the limit.
- [Text by Claude could also contain something harmful, because it read untrusted text] → It is treated like vacancy text: plain text, never markup or links.
- [The shared layout is not loaded again when the user opens another vacancy, so the list can be older than the vacancy] → A reload updates both. Runs happen about once a day.
- [The look of the sign-in and approval pages changes] → Their behavior and tests stay as they are.
- [Tests in Chromium only] → The maintainer checks a real phone before the step is closed.

## Migration Plan

No migration. To undo it, revert the pull request.
