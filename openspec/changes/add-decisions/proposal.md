# Proposal

## Why

The agent now finds vacancies and analyzes them, but the user cannot answer. Every vacancy stays in the list forever, and the next search does not learn what the user thought of the last one. Deciding is the one part of the work that belongs to the user, so it has to be quick and has to have an effect.

## What Changes

- The user decides about each vacancy: **I applied**, **Later** or **Not for me**. A decision can be changed or taken back. For "Not for me" the user can add a short reason.
- The list shows first what still needs a decision, grouped by Claude's recommendation as today. Below it are "Later", "Applied" and "Not for me".
- A vacancy that the user declined does not come back, also after a long time.
- `start_search` also returns the latest decisions with their reasons, so that the next search chooses better.
- A vacancy that the user applied to or declined is not analyzed any more, which saves usage.
- The user can add a vacancy by hand: for platforms that forbid automation, such as DOU and LinkedIn.
- The user can ask for a new analysis, for example after changing facts. The old one stays visible until the new one is saved.

Not included: what happens after applying, such as interviews and notes (milestone 5), deleting vacancies, filters, deciding about several at once, and applying on the user's behalf, which JobPilot never does.

## Capabilities

### New Capabilities

- `vacancy-decisions`: the user's answer to a vacancy, and vacancies that the user adds.

### Modified Capabilities

- `vacancy-search`: decisions are part of what a search receives, and a declined vacancy stays known.
- `vacancy-analysis`: which vacancies are analyzed, and a new analysis in place of an old one.
- `analysis-results`: the list is sorted by decisions, and the origin of a text that the user added.
- `data-access`: only the user decides, never a connected application.

## Impact

- One migration: columns for the decision, a fourth role `vacancy_keeper` with three functions, and changed versions of `start_search`, `add_vacancy`, `claim_vacancies` and `save_analysis`.
- Pages: the list, the page of a vacancy, and a new form for adding one.
- No new MCP tool. The output of `start_search` and the guidance for the search change.
- The pages need mockups first, because the approved ones do not show decisions.
