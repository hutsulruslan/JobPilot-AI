# Design system

Approved by the maintainer on 2026-12-30. The whole design is described here, but only a part is built: sections and rows marked **planned** have no code yet, and [Order](#order) says when they come. Everything else exists.

Direction: **Thread**. Quiet neutral surfaces; the evidence is the most visible thing on the screen. A line runs from each requirement to the confirmed facts that prove it, and a gap is a dashed box without a line.

## Principles

- Color is for status only. Surfaces differ by tone, not by borders.
- Every status has an icon, a word and a color.
- Skip is neutral: an honest skip is a good result. Red means failure and nothing else.
- Never show a score or a percentage of fit. Say "3 requirements supported, 2 gaps".
- Vacancy text is quoted source content. It has its own surface, border and label, is rendered as text only, and has ligatures off.
- Show the full original text next to everything Claude considered: beside supported requirements, gaps and open questions when there is room, otherwise below them. JobPilot cannot detect an omission itself: it stores the vacancy as one text, without a list of requirements.
- Say only what JobPilot knows. It cannot see Claude's "Always allow" setting, so the UI says so.

## Tokens

Defined once in `src/app/globals.css` with `light-dark(light, dark)`. A token is added there with the first page that uses it.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--color-canvas` | `#fbfbfa` | `#0f0f10` | Page |
| `--color-sidebar` | `#f3f3f1` | `#0a0a0b` | Navigation |
| `--color-surface` | `#f1f1ef` | `#171719` | Card |
| `--color-raised` | `#e5e5e2` | `#212124` | Selected item, secondary button |
| `--color-quote` | `#ffffff` | `#050506` | Vacancy text, field background |
| `--color-line` | `#dcdcd8` | `#2a2a2e` | Decorative line |
| `--color-control` | `#7b7b82` | `#74747d` | Field border, border of a gap |
| `--color-ink` | `#17171a` | `#f4f4f5` | Text, primary action, focus |
| `--color-muted` | `#56565d` | `#a5a5ad` | Secondary text |
| `--color-thread` | `#7b7b82` | `#77777f` | Evidence line |
| `--color-apply` | `#0a6540` | `#55c98f` | Apply, success |
| `--color-consider` | `#744800` | `#e3b655` | Consider, attention |
| `--color-skip` | `#505057` | `#b3b3bb` | Skip, queued |
| `--color-fail` | `#a8231b` | `#f58f8f` | Failure |

- Type: Geist. `title` 28/1.15 (25 on a phone), `heading` 18/1.3, `body` 15/1.5, `node` 14/1.45 for explanations, `small` 13/1.5, fields 16. Nothing below 13. Geist comes through `next/font/google`, which serves it from our own address; the browser loads Cyrillic when a page contains it. Planned: Doto 800 at 56 px, only for the numbers on Overview. Both fonts are OFL.
- Spacing: steps of 4 px. Radius: control 10, card 14, dialog 18. Only dialogs have a shadow, `--shadow-float`.
- Icons: Lucide, 14 to 18 px, stroke 1.6.

## Status

| Status | Icon | When | Source |
| --- | --- | --- | --- |
| Apply, Consider, Skip | `circle-check`, `circle-help`, `circle-minus` | The vacancy is `done` | `analyses.recommendation` |
| Queued | `clock` | Waits for a run | `vacancies.status` |
| Analyzing | `circle-dashed` | Claimed by the current run | `vacancies.status` |
| Stalled (vacancy) | `triangle-alert` | Its claim has expired and no new run has started | Derived in the UI |
| Failed (vacancy) | `circle-x` | Third refused save in a run, or third expired claim | `vacancies.status` |
| Running | `circle-dashed` | The run holds vacancies | `runs.status` |
| Stalled (run) | `triangle-alert` | The run is `running`, but its claims have expired | Derived in the UI |
| Completed | `circle-check` | Everything processed. With zero vacancies say "Nothing was waiting" | `runs.status` |
| Failed (run) | `circle-x` | Interrupted; its vacancies went back to the queue | `runs.status` |

## Navigation

- One `<nav>` for all signed-in pages: Vacancies, Profile, Connections, Settings. An entry is added together with its page.
- From 1140 px it stands at the side with names (216 px), from 700 px as icons (64 px) whose names appear as a hint for the mouse and the keyboard, below that as a bar at the bottom with icons and names.
- The first link of every page skips it. It stays on "not found" and error pages.
- Planned: counters beside the entries, and the state of the connection at the bottom.

## Vacancies

- One screen for the list and the vacancy. The groups of what needs a decision are Apply, Consider, Skip and Not analyzed, newest vacancy first. Below a line follow Later, Applied and Not for me; the last two are closed and show their number. A closed group opens for the vacancy that the page shows, and the list keeps its place when a vacancy opens. From 1000 px of width the list stands beside the vacancy and the first vacancy is already open; below that they are separate views.
- The list also holds the latest run above it, until Overview exists.
- "Your decision" stands directly below the result: I applied, Later, Not for me. The chosen one is filled with ink, without a color, because color belongs to Claude's recommendation. One click saves; "Take back" and the optional reason appear afterwards. On a phone the three buttons stay in one row.
- "Ask for a new analysis" stands beside "Compare with the original". A note above them says that a new one is planned, running or failed, while the old one stays.
- `/vacancies/new` has the same layout as the form for a fact. A message about the whole form stands above its fields and gets the focus, because the fields can fill a phone.
- The page of an analyzed vacancy: result in words, requirements beside facts, questions for the employer, then the original text with everything Claude considered.
- Requirements (47%) and facts (39%) stand in two columns when their container is wider than 540 px. Each fact is shown once. Lines of one fact end side by side, 9 px apart or closer, so that all reach the box. A match under the pointer or the focus gets a raised surface, as do its facts; its lines turn to ink and the others fade. Text never fades, because it would lose its contrast.
- Without room or without JavaScript, the facts are listed inside each match. Screen readers always get this list; the lines and the second column are hidden from them.
- Planned: filters, which stay when a vacancy opens.
- Planned: a button hides the list into a narrow strip. A mouse that rests on the strip for 120 ms opens the list and pushes the content aside; it closes 300 ms after the mouse leaves, or with Esc. The button keeps it open. The layout changes once and both parts slide with `transform` for 240 ms, so no size is animated. Below 1000 px of width there is no room for both, so the list opens over the page. Keyboard and touch use the button, so hover is never the only way.
- The full vacancy text is always shown in JobPilot. If it needs more than 12 lines of about 80 characters, it starts with 12 lines and a "Show full text" button. A limit by characters would offer the button for texts that already fit. Keep its line breaks.
- Planned, with the first such source: if a source delivers only an excerpt, say so next to the text.

## Profile

- `/profile` has one card with the confirmed facts by kind, and beside it one with those that are not confirmed, each with a "Confirm" button. Below 860 px the unconfirmed ones come first. Without any, their card is absent. Each kind has an icon.
- Adding and editing have pages of their own with the same form. Beside it stand what saving does and, for an existing fact, its deletion.
- After saving, the user returns to the list at that fact. The saved fact is the confirmation, so there is no toast.
- An empty profile says why facts matter and offers to add the first one.
- Fields have a visible label above and a hint below. The form keeps everything typed when saving fails.
- A dialog is only for an action with consequences. It names what is affected, and the focus starts on the safe button.

## Connections and settings

- `/connections` lists the connected applications with the time of the approval and says when vacancies were last requested. Planned: the guide `Connect your AI`.
- `/settings` has theme (System, Light, Dark), motion (System, On, Off) and sign-out. The choices are buttons of a form, so they also work without JavaScript.

## Errors

Say what happened, whether data is safe, and what to do next. No codes.

| What broke | Show it |
| --- | --- |
| One field | Text with an icon under the field, `aria-invalid`, `aria-describedby`; the first such field gets the focus |
| One action | Beside the control, above a long form, or inside the dialog that started it |
| A part of a page | A note in place of that part |
| The whole page | A page that says so, with "Try again". The navigation stays |

A toast confirms a change for five seconds: ink, at the bottom, above the menu of a phone. It repeats what the page shows, so nobody has to catch it, and it never holds an error or a control.

A limit or an ended session is not a failure and stays neutral. A failed sign-in has one message for every cause.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--duration-quick` | 140 ms | Hover, selection |
| `--duration-base` | 240 ms | Page, dialog: they fade in and do not move |
| `--duration-thread` | 520 ms | Evidence lines, once per opened vacancy |

- Animate `transform` and `opacity`. The evidence lines are the only exception.
- Never move: text being read, vacancy text, numbers, the Running status, the focus ring, layout.
- Scrollbars inside the page are 6 px, without a track, and stronger only under the pointer.
- No loops. Planned: loading placeholders stand still and appear after 300 ms.
- Setting: System, On, Off. An explicit choice wins over `prefers-reduced-motion`. The variant `still` in `globals.css` is the one place that switches everything off.

## Implementation rules

- No `style` attributes in server-rendered HTML: the content security policy blocks them. Use classes and SVG attributes.
- Theme and motion choices live in two cookies. Only the known words are accepted. The root layout sets `data-theme` and `data-motion` on `<html>`; "System" stores and sets nothing, so the device decides.
- Dialogs use the native `<dialog>`, which handles the focus and Esc.
- A component moves to `src/components/` when pages outside one route folder use it. Until then it stays beside its page.

## Order

1. Milestone 1, step 4 (built): tokens, Geist, logo, buttons, states, the list beside the vacancy, evidence as a list, the original text beside the analysis, run progress. The theme follows the system.
2. Milestone 2, step 1 (built): fields, dialog, empty profile, profile pages, a header with links to both sections. A toast was planned but not needed there.
3. Milestone 2, change `add-app-shell` (built): navigation, profile in two cards, evidence lines, connections page, motion, theme and motion settings. The sign-in page follows in a change of its own.
4. Milestone 2, change `add-decisions` (built): decisions, the groups for them, adding a vacancy, a new analysis, toast.
5. Milestone 3: Overview, filters, the button that hides the list, Connect your AI, loading placeholders.
6. Milestone 6: landing page.

Charts wait until there are about 14 days of history: one series, one neutral tone, axis from zero, a table view.

## Done means

Both themes and motion off reviewed; 360 px without sideways scrolling; text contrast 4.5:1, fields and meaningful lines 3:1; full keyboard use with visible focus; empty, loading, error and long-text states; no content security policy errors in the console.
