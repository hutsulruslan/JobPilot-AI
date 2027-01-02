# Proposal

## Why

In the trial, Jobicy alone gave few suitable vacancies, and only five for Ukraine. Djinni is the platform where the maintainer's market is. Its support recommends the RSS feed for receiving vacancies. Djinni's MCP server can also apply and write to recruiters, so JobPilot does not use it.

Claude cannot read a feed through a connector, and it would have to copy the long texts. JobPilot can read the feed for it and store the texts exactly.

## What Changes

- Two new MCP tools. `search_djinni` returns a compact list of vacancies that are not known yet. `read_djinni_vacancy` returns one complete text.
- For an address at Djinni, `add_vacancy` takes title and text from the feed. Claude sends neither, so nothing is shortened or changed.
- A vacancy can be without a company, because the feed has no such field. The pages then say that the company is not named.
- JobPilot reads the feed only when a signed-in user's assistant asks. There is no collector in the background.
- The search task needs only the JobPilot connector for Djinni, and Jobicy's as before.

Not included: Djinni's MCP server and account, applying, feeds of other platforms, a general reader for any address, and a button for searching on the site.

## Capabilities

### Modified Capabilities

- `vacancy-search`: Djinni as a source that JobPilot reads itself, and vacancies without a company.
- `mcp-access`: seven tools instead of five.
- `analysis-results`: a missing company, and who copied the text.
- `data-access`: the company may be missing.

## Impact

- One migration: `vacancies.company` becomes optional, `add_vacancy` accepts a missing company.
- New code in `src/lib/djinni/`, which is the first outgoing request of JobPilot to a job source.
- Both task prompts, `docs/architecture.md` and `docs/product-context.md`.
- Depends on `add-vacancy-search`.

## Open question

Djinni's answer does not say whether the full text may be stored. Now only the maintainer uses JobPilot, and every text links its original. This must be asked again before JobPilot opens to other users.
