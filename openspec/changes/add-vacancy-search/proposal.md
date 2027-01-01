# Proposal

## Why

JobPilot is meant to be an agent that finds suitable vacancies and analyzes them by itself, so that the user opens the site and sees good options. The analysis works. The finding does not exist yet: vacancies come only from prepared test data.

Job platforms now offer MCP servers, so the user's Claude can search them directly. What Claude lacks between two runs is what JobPilot adds: what the user is looking for, and what is already known.

## What Changes

- The user describes what they are looking for: roles, work format, place, pay, and what to avoid.
- Two new MCP tools. `start_search` gives Claude these criteria and the vacancies that are already known. `add_vacancy` stores one new vacancy with its full text and its address.
- Claude adds at most 5 vacancies per search, chosen as the most promising ones. That is as many as one analysis run takes, so the queue does not grow.
- The same vacancy is stored once, also when it comes from two sources or with another tracking address.
- The site shows when Claude searched last and how many vacancies it added, also when there were none.
- A vacancy keeps its place and its pay when the source names them. The site shows them, and the analysis receives them.
- The text of a vacancy is shown without its formatting tags.
- Disconnecting an application asks for confirmation first, as in the approved mockup.
- A vacancy with invisible characters shows a warning, because these can hide text from the user that Claude reads.
- The setup guide describes two daily tasks: the search, connected to JobPilot and Jobicy, and the analysis, connected to JobPilot only.

Not included: other sources than Jobicy, the user's decision about each vacancy and adding one by hand (both next), deleting vacancies, and searching from the site with a button, because JobPilot cannot start Claude.

## Capabilities

### New Capabilities

- `vacancy-search`: what the user is looking for, and how an assistant finds and adds vacancies.

### Modified Capabilities

- `mcp-access`: five tools instead of three, and guidance for the search.
- `data-access`: the new tables and the rules for writing to them.
- `analysis-results`: the latest search, place and pay, readable text, and the warning about invisible characters.
- `claude-connection`: disconnecting takes two steps.

## Impact

- **Database:** one migration: tables for the criteria and the searches, two columns on vacancies, a narrow role for adding vacancies, and functions.
- **MCP:** two tools and a longer server instruction. The three existing tools stay the same.
- **Code:** a page for the criteria, the latest search above the list, the warning on a vacancy. These come after `add-app-shell` is merged, because it moves the same files.
- **Usage:** a search reads results and writes up to 5 full texts, so it costs more of the user's Claude limit than an analysis. The trial measures how much.
- **Docs:** tools, data model and injection in `docs/architecture.md`, both tasks in `docs/staging-setup.md`.
