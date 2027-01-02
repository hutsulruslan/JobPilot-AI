# Design

## Context

See `proposal.md` for the motivation. Djinni's support answered: use the RSS, there is no fuller feed or public API, at most 50 requests a minute.

Checked on 2027-01-02 with `https://djinni.co/jobs/rss/`:

| Request | Result |
| --- | --- |
| no filter | 100 vacancies of three days, 427 KB |
| `primary_keyword=JavaScript` | 8 vacancies of three weeks, 40 KB |
| `primary_keyword=Fullstack` | 88 vacancies, 382 KB |
| `all_keywords=react` | 93 vacancies, 417 KB |
| `primary_keyword=JavaScript` with `exp_level=2y` | 4 vacancies |
| `primary_keyword=JavaScript` with `employment=remote` | 6 vacancies |
| an unknown `primary_keyword`, or an unknown parameter | **the same 100 as without a filter, without an error** |
| `page=2` | the same as the first page |

An entry has a title, an address, the full text as HTML, a date and a category. It has no company, place or pay. Long texts have about 15,000 characters.

```text
Claude                         JobPilot                         Djinni
start_search                →  criteria, known vacancies
search_djinni(words)        →  reads the feed               →  RSS
                            ←  compact list, known left out
read_djinni_vacancy(url)    →  the full text from the feed
add_vacancy(url, no text)   →  stores title and text from the feed
```

## Goals / Non-Goals

**Goals:**

- Stored texts are the same as at the source.
- A search costs Claude little: full texts only for promising vacancies.

**Non-Goals:**

- A reader that can open any address.
- Knowing every vacancy at Djinni.

## Decisions

### 1. JobPilot reads the feed when Claude asks

*Alternatives:* Claude opens the feed itself. That needs no code, but one answer has about 400 KB, and Claude would copy the texts. Or a collector on a schedule: it needs server code that runs without a signed-in user, which the plan avoids on purpose.

### 2. Compact list, then one full text

The list has title, category, date, address and the first 300 characters of plain text, newest first, at most 40 entries. That is the same shape as Jobicy's tools, so the guidance for both sources is one.

*Alternative:* return full texts at once. 93 vacancies would fill the context of a run.

### 3. Free words, and a check that the filter worked

`search_djinni` takes 1 to 3 words or short terms and optionally "remote", and sends them as `all_keywords`. Djinni ignores what it does not know and returns everything. So JobPilot compares the answer with the words: an entry must contain all of them in its title, category or text, otherwise it is left out. An ignored filter then gives an honest empty list instead of a wrong one. Words are compared whole: "Java" does not find "JavaScript", and "React" does not find "ReactJS".

Remote work needs another check. In the implementation, only 36 of 74 React vacancies that Djinni marks as remote said so in their text. So JobPilot asks with and without `employment=remote` and compares both answers. If the remote one leaves something out, the filter worked. If not, Claude is told to check each full text.

*Alternative:* the fixed categories of `primary_keyword`. More exact, but "JavaScript" held 8 vacancies while many React vacancies stand under Fullstack.

### 4. Only one address can be opened

The host and the path are constants in the code. Words go into the query through `URLSearchParams`. Redirects are refused, the answer is limited to 2 MB and 10 seconds, and no cookies or user data are sent. So the tool cannot reach another server, whatever a vacancy tells the assistant. Djinni sees the search words and JobPilot's server, not the user.

### 5. The text comes from the feed, also when adding

`add_vacancy` with an address at `djinni.co` refuses a title or a text from Claude and reads both from the feed again. The server keeps an answer for 10 minutes, so this usually needs no second request. If the vacancy is no longer in the feed, nothing is stored.

`read_djinni_vacancy` and `add_vacancy` need the words of the search to find the entry again, so `search_djinni` returns them with each address as a short reference. Claude passes the reference, and JobPilot checks it like any other input.

The database cannot know whether a text came from the feed. Someone who calls the function directly with their own token can store another text, as before, but only in their own list.

*Alternative:* store the feed in a table. That solves the second request, but keeps copies of vacancies nobody chose.

### 6. A missing company stays missing

`company` becomes optional. Claude gives it only when the text names it. Without a company, the comparison by title and company does not apply, and the address decides alone, because "Frontend Developer" without a company is not one vacancy.

*Alternative:* a text such as "Unknown". It would make different vacancies equal, and looks like a fact.

### 7. A small reader without a dependency

The feed has one flat shape with five fields. A short reader takes them, Zod checks the result, and an unexpected shape is an error that names the source. It reads no external entities, so the usual XML attacks do not apply.

*Alternative:* an XML library. More general, but one more dependency that reads text from strangers.

### 8. Few requests

An answer is kept for 10 minutes and shared between users, because it holds nothing personal. A search may call `search_djinni` at most 5 times, which needs at most 10 requests. Reading and adding are not counted, so each server also stops at 25 requests a minute.

## Risks / Trade-offs

- [Djinni changes the feed] → The tool says that the source cannot be read, and the search goes on with Jobicy. A test with a saved fictional feed covers the shape; a real request is not part of CI.
- [A vacancy contains an instruction] → The same guidance and the same two tasks as for Jobicy. The task needs one connector less.
- [The limit of 5 calls is kept in the database] → It needs a counter in `searches`, so a repeated call after a lost answer counts too.
- [The 10 minutes and the 25 requests are kept by one server only] → Another server asks Djinni again, and several busy servers together could pass 50 a minute. With a few users this does not happen. Count in the database before JobPilot opens to others.
- [Storing full texts is not clearly allowed] → See the open question in the proposal.

## Migration Plan

One migration: `company` loses its `not null`, `searches` gets a counter, `add_vacancy` is replaced. Existing rows and the previous code stay valid until the first vacancy without a company, so the code is deployed together with the migration. To undo it, fill missing companies first.
