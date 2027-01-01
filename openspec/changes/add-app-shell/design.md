# Design

## Context

The approved look is in `docs/design-system.md` and in the clickable mockups (screens, system) that the maintainer keeps. The mockup of the profile was made before facts could be edited, so this change comes with a mockup for the list, the form and the deletion step.

Constraints: the content security policy blocks `style` attributes in server-rendered HTML and scripts without a nonce; every page is rendered on request; the vacancy list must keep its scroll position.

## Goals / Non-Goals

**Goals:**

- One place for the menu, used by all signed-in pages.
- Every animation can be switched off in one place.

**Non-Goals:**

- New data or new queries beyond the latest run on the connections page.
- Entries in the menu for pages that do not exist.

## Decisions

### 1. One route group for signed-in pages

A shared layout checks the session once and holds the menu. The vacancies keep their own inner layout with the list. Addresses do not change. `not-found` and `error` inside the group then keep the menu.

*Alternative:* a menu component placed in each layout, as the header is now. Less moving of files, but each new page must remember both the check and the menu.

The check in the layout is only for a friendly redirect. Data stays protected by RLS, and every Server Action still runs with the user's own session.

### 2. Theme and motion in cookies, applied on the server

The root layout reads two cookies and sets `data-theme` and `data-motion` on `<html>`, so the first paint is already right. Only the known values are accepted; anything else sets nothing. CSS does the rest: `color-scheme` for the theme, and one rule that removes animations and transitions.

*Alternatives:* local storage needs a script before the first paint. A column in the database would follow the user between devices, but needs a migration and a write path for something this small.

### 3. Lines are drawn in SVG after layout

The boxes are ordinary HTML in two columns. A small client component measures them and sets the paths, again when a `ResizeObserver` reports a change. Without JavaScript, or in a narrow container, the facts are listed inside each match, which is also what screen readers get. The SVG is hidden from them.

*Alternatives:* CSS borders cannot connect boxes of unknown height. A chart library would be a large dependency for a few curves.

### 4. Animations in CSS only

`transform` and `opacity`, plus the length of the evidence lines. No animation library, no loops, no delay before content can be used.

### 5. The menu on a phone is the same list

One `<nav>` changes its place with CSS. Two menus, as in the mockup, would be read twice or need hiding.

## Risks / Trade-offs

- [Moving files touches the same pages as the CV import] → The CV import changes no page until this change is merged, except the text of the approval page.
- [Lines can end beside their boxes after a font or size change] → A browser test compares the ends of the lines with the boxes, also after a resize.
- [Two more entries than today's header on a narrow screen] → Four entries fit 360 px; the browser test checks it.
- [Motion on a slow device] → Nothing waits for an animation.

## Migration Plan

No data changes. Reverting the pull request restores the old pages; the two cookies are then ignored.
