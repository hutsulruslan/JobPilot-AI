# Design

## Context

See `proposal.md` for the motivation. Checked on 2027-01-01 by connecting to the public MCP server of Jobicy (`https://jobicy.com/mcp`): it needs no account, and all its 15 tools are marked as reading only. `search_jobs` returns compact results and `get_job` one complete vacancy. Its terms allow storing vacancies and analyzing them with AI when the source is named and linked.

```text
Task 1, daily: search                       Task 2, daily, later: analysis
connectors: JobPilot, Jobicy                connector: JobPilot only
  start_search → criteria, known vacancies    get_profile
  Jobicy search_jobs → compact results        get_pending_vacancies
  leave out known and unsuitable ones         save_analysis, once per vacancy
  Jobicy get_job → full text
  add_vacancy, once per new vacancy
```

## Goals / Non-Goals

**Goals:**

- The user sees a few promising vacancies each day, not everything that exists.
- Text from strangers and the user's career facts do not meet in a session that has another connector.

**Non-Goals:**

- A complete copy of any source.
- Judging a vacancy during the search. The analysis does that, with evidence.

## Decisions

### 1. The agent searches, JobPilot remembers

*Alternative:* JobPilot collects through an open API, as planned before. That costs no Claude usage and copies texts exactly, but it needs code for each source, a schedule without a signed-in user, and a filter that understands less than Claude. It stays possible for a source without an MCP server.

### 2. Two tasks instead of one

During the search Claude reads many texts from strangers and is connected to another server. That is where a hidden instruction could make it send something out. So this task gets only the criteria, which are not secret, and the analysis, which reads the profile, has no other connector.

This is a separation by setup, not by force: the JobPilot connector offers all tools in both tasks. The guidance forbids `get_profile` during a search, and JobPilot cannot enforce more.

*Alternative:* one task for everything. Simpler to set up and one start less, but the profile, strangers' texts and a way out would be together in one session.

### 3. `start_search` returns what is known

Claude can leave out known vacancies before it reads their full text, which is the expensive part. The list is limited to 30 days and 200 entries. The database checks again when a vacancy is added, so an entry missing from the list cannot create a duplicate.

*Alternative:* a tool that checks a list of addresses. More exact for long histories, but one more tool and one more call in every search.

### 4. Claude copies the full text

This works for every source and adds no code for any of them. Two weaknesses: it uses the output limit, and a model may shorten a text. The trial compares copied texts with the originals from Jobicy's API. If they differ in substance, JobPilot fetches the text itself for known sources, and only this decision changes. The page says who copied the text, and links the original.

### 5. Same address, or same title and company

The database keeps the address without the fragment, tracking parameters and a slash at the end, with a unique index for each user. Title and company are compared without regard to capitals and spaces. Two different openings with the same title at one company within 60 days count as one; that is rarer than the same opening on two platforms.

### 6. A third role, `vacancy_finder`

It may insert searches and vacancies and raise the counter of a search. It cannot touch analyses, facts or criteria. The criteria are written by `profile_writer`, which already refuses tokens of applications, because an assistant that rewrites the criteria would decide for the user what they look for.

### 7. The host is the source

The assistant's word about the source would be a claim. The host of the address can be checked by anyone. `https` only, no user name or password in it. JobPilot never opens the address itself, so it cannot be used to reach internal servers.

### 8. Invisible characters are found when the page is shown

A pure function looks for Unicode tag characters, direction controls, zero-width characters outside emoji and scripts that need them, and other format characters. Nothing is removed: the stored text is what Claude read. The warning also covers vacancies that are already stored.

### 9. Place and pay are texts from the source

Two optional short texts, copied as the source writes them, for example "Remote, EMEA" or "$60,000-80,000 a year". They are untrusted like the rest of a vacancy. The trial showed why they matter: many remote vacancies are limited to one region, and sources often name it outside the text.

*Alternative:* separate fields for country, currency and amounts. They allow filters, but Claude would have to interpret what the source says, and a wrong number looks like a fact. Filters are not planned in this milestone.

### 10. Only harmless tags disappear

Sources deliver texts as HTML. The page hides known formatting tags without attributes and decodes entities. Comments, tags with attributes and unknown tags stay visible as text, because they can carry words that Claude reads. Hiding them would hide an instruction from the user. The stored text stays unchanged, and the page never renders HTML from a vacancy.

*Alternative:* render sanitized HTML. It looks better, but needs a new dependency and a list of rules that must never be wrong.

## Risks / Trade-offs

- [A search result contains a hidden instruction] → Jobicy's tools only read. The worst results are a bad vacancy in the list or facts read against the guidance and sent as a search term. Tested with a prepared vacancy that asks for both.
- [The criteria are sent to the source as search terms] → That is the purpose. The criteria page says so, and that they are not the place for private details.
- [Claude picks badly] → The trial looks at what was left out, not only at what was added.
- [Five long texts cost much of the usage limit] → Measured in the trial. The number can be lowered in one place.
- [Real vacancies on staging] → They are public, and the criteria and facts there are fictional. They are deleted after the trial.

## Migration Plan

One new migration that only adds. The previous code works with it. To undo it: drop the functions, the role, the two tables and the new columns. Vacancies stay.
