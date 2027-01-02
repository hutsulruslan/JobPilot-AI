# Architecture

Last updated: 2027-01-02. Implemented so far: sign-in, the data model and its isolation, the MCP server, the connection of Claude through OAuth, the pages that show the results, the pages where users manage their facts, the search for vacancies with its criteria, at Djinni and at sources that Claude connects to itself, and the decisions of the user with vacancies that they add. Staging is running, and a scheduled run has completed on it.

## Overview

One Next.js application and one Supabase project. The UI and the MCP server are two entrances to the same domain logic and database.

```text
User ──────────► JobPilot UI ──┐
                               ├──► domain logic ──► Supabase (RLS)
User's Claude ─► JobPilot MCP ─┘
```

The direction matters: Claude calls JobPilot. JobPilot never calls Claude, so it holds no AI credentials.

## Search and analysis

Two separate runs, each started by a schedule or by the user asking Claude. The search fills the queue, the analysis empties it:

```text
Search (connectors: JobPilot, and Jobicy or another job source if wanted)
  → start_search            records a search, returns the criteria, the known vacancies and the latest decisions
  → search_djinni           JobPilot reads Djinni's feed, returns a compact list without known vacancies
    read_djinni_vacancy     one full text from the feed
  → the source's own tools  the same at a source with a connector: Claude searches and reads the full texts
  → add_vacancy             once per new vacancy, at most 5; it waits in the queue
```

The agent searches, JobPilot remembers. JobPilot has no collector and never opens the address of a vacancy, so nobody can make it call an internal server. The one thing it requests is [the feed of Djinni](#the-feed-of-djinni). The runs are separate because the search meets many texts from strangers and another server, and the analysis reads the profile; see [Prompt injection](#prompt-injection).

```text
Analysis (connector: JobPilot only)
  → get_profile             returns confirmed facts with ids; nothing confirmed ends the run here
  → get_pending_vacancies   creates a run, claims a small batch
  → Claude compares them
  → save_analysis           once per vacancy, validated and stored
  → the UI shows results and run state
```

The user closes the circle. They decide about each vacancy, and the next search receives the decisions; see [Decisions](#decisions).

## MCP tools (prototype)

| Tool | Input | Effect |
| --- | --- | --- |
| `start_search` | `trigger` (`manual` or `scheduled`, default `manual`) | Records a search, returns the criteria, the vacancies of the last 30 days, at most 200, and the latest 20 decisions of the last 60 days |
| `search_djinni` | `search_id`, `words` (1 to 3), `remote` (default `false`) | Counts the call, returns at most 40 new vacancies of the feed that contain the words: title, category, date, address, the first 300 characters |
| `read_djinni_vacancy` | `url`, `reference` | Returns the title and the full text from the feed |
| `add_vacancy` | `search_id`, `url`, `title` and `description`, or for Djinni `reference` in their place, optionally `company`, `location` and `pay` | Stores one new vacancy as queued, unless it is known |
| `get_profile` | none | Returns the user's confirmed profile items |
| `get_pending_vacancies` | `limit` (1 to 5, default 5), `trigger` (`manual` or `scheduled`, default `manual`) | Creates a run, claims the oldest queued vacancies that are neither applied nor declined, returns them with `run_id` |
| `save_analysis` | `run_id`, `vacancy_id`, `recommendation`, `matches`, `gaps`, `uncertainties` | Validates and stores one result, in place of one from an earlier run, marks the vacancy done |

The set is narrow on purpose. No tool deletes data, changes the profile or the criteria, or contacts a person. The server also sends instructions that explain the order of the calls for both runs, so a client needs no other guidance.

`add_vacancy` stores nothing when:

- a text is missing or too long (title, company, place and pay 200 characters, full text 30,000);
- an address at Djinni comes with a title or a text from Claude, or its vacancy is no longer in the feed;
- the address is not `https`, contains a user name or password, or names no public host, such as an IP address;
- the search is unknown, belongs to someone else or started more than two hours ago;
- the search already added 5 vacancies;
- the vacancy is known: the same address, or the same title and company within 60 days, without a limit if the user declined it. Without a company only the address counts, because "Frontend Developer" alone is not one vacancy. This is a normal answer and not an error, so repeating a call is harmless.

The source of a vacancy is the host of its address, not a name that Claude chooses. Addresses are compared without scheme, fragment, tracking parameters and a slash at the end; `vacancy_address_key` lists the parameters. A user can start 5 searches within 24 hours. Without criteria a search does not start.

Company, place and pay are short texts as the source writes them, such as "Remote, EMEA", because sources often name them outside the full text. An empty one counts as not named, and `get_pending_vacancies` then returns `null`. They are untrusted like the rest of a vacancy, and nothing interprets them.

`save_analysis` rejects a result when:

- it does not match the Zod schema;
- the vacancy is not currently claimed by that run;
- a match cites no profile item, or one that does not exist, is unconfirmed or belongs to someone else.

The database checks the same rules for vacancies, analyses and evidence again, so a call that skips the MCP server cannot store anything invalid either. For a wrong shape it gets a plain error that is not counted as a refusal.

A user can start 20 runs within 24 hours; only calls that arrive at the same moment can exceed this. Every run counts, also one that found an empty queue. After that `get_pending_vacancies` starts nothing and returns the refusal `run_limit_reached` with the time of the next possible run and the instruction to stop. A run that already holds vacancies can still save them.

Validation proves that the evidence exists, not that the reasoning is right. The user still reviews it.

A refusal is a tool error with a code, the reason and one next step, so the model can correct the call. Wrong shapes and wrong evidence count together: the third refusal within a run marks the vacancy `failed`, so a model cannot spend the user's usage limit on one vacancy. For this reason the tools check their input themselves; the SDK would refuse it before it could be counted. A call without valid `run_id` and `vacancy_id` belongs to no vacancy and is not counted; only a limit in the client can stop such a loop. Internal errors reveal no details and tell the client to retry once, then stop.

## The feed of Djinni

Djinni's support recommends its RSS feed and allows 50 requests a minute. Claude could not read it through a connector and would have to copy the long texts, so JobPilot reads it, in `src/lib/djinni/`, and only while a tool call of a signed-in user waits for it.

- **One address.** Host and path are constants. The words go into the query through `URLSearchParams`, so nothing in them changes where the request goes. Redirects are refused, and no cookies or user data are sent. Djinni sees the words and the server of JobPilot.
- **Limits while reading.** The connection ends after 2 MB or 10 seconds, whatever Djinni announced.
- **One shape.** `feed.ts` reads five fields without an XML library and expands no entities of its own. Anything unexpected is an error that names no content of the feed, and the tool tells Claude to go on without Djinni.
- **The filter is checked.** Djinni ignores a filter that it does not know and answers with the 100 latest vacancies of all categories, without an error. So only entries with all the words in title, category or text are returned. Words are compared whole: "Java" does not find "JavaScript". Djinni's own search also leaves out vacancies that contain the words, more often when words are combined, and treats "frontend" and "front-end" as different. So the tool tells Claude to search one word at a time and to try other spellings.
- **Remote work is checked in another way.** Only about half of the vacancies that Djinni marks as remote say so in their text. JobPilot therefore asks for the same words with and without `employment=remote`. If the remote answer leaves something out, the filter worked. If both are the same, Claude is told that it was not confirmed.
- **The text is exact.** `search_djinni` returns a reference with each address: the words of the search. With it JobPilot finds the vacancy again and stores title and text from the feed. Any address at Djinni is treated this way, so Claude cannot pass off a text of its own. Someone who calls the database directly can, but only in their own list.
- **Few requests.** An answer is kept in memory for 10 minutes, for all users, because it holds nothing personal. The database allows 5 calls of `search_djinni` for each search; with `remote` a call needs two requests. Each server also stops at 25 requests a minute, because reading and adding are not counted.

## Repeated and interrupted runs

- A vacancy is `queued`, `analyzing`, `done` or `failed`.
- Claiming is atomic, so scheduled and manual runs never take the same vacancy.
- A claim expires after 30 minutes. The next `get_pending_vacancies` call, not a timer, returns the vacancy to the queue and marks the old run `failed`. When the third claim of a vacancy expires, it becomes `failed`.
- A late result is accepted as long as no other run has started.
- There is one current analysis per vacancy, so repeating a call cannot create duplicates. A repeated save changes nothing.
- The user can send an analyzed or failed vacancy back to the queue. Its analysis stays until `save_analysis` of another run replaces it, so a run that fails or never happens costs nothing.

## Decisions

A vacancy has three states that do not depend on each other: where it is in the queue (`status`), what Claude recommends (`analyses`), and what the user decided (`decision`: `applied`, `later`, `declined` or nothing). A decision never changes the recommendation, so a difference between the two stays visible. "Applied" records what the user did at the source. JobPilot sends nothing.

- **They end the work.** Applied and declined vacancies are not claimed. When the user takes the decision back, the vacancy waits again. An analysis that has already begun is finished.
- **They teach the search, not the analysis.** `start_search` returns them with the reasons. The guidance says that the criteria come first, that one "declined" without a reason is no rule, and that a reason never goes to a source. JobPilot cannot enforce the last one. The analysis compares a vacancy with facts, and an opinion is not evidence, so it does not receive them.
- **Three kinds of text stay apart.** In `start_search`, the title and the company are `untrusted_content`; the decision and the reason, which the user wrote, stand beside it.
- **Only the website decides.** The functions refuse the token of a connected application, so an assistant that follows a hidden instruction cannot decline a good vacancy.

The user can also add a vacancy, for platforms that forbid automation. They paste the text; JobPilot stores the address and does not open it. Such a row has the source `user`, which cannot be the host of an address. The rule for a known vacancy, `find_known_vacancy`, is the same as for a search, and at most 50 fit into 24 hours.

## Results pages

All pages for signed-in users are in one route group, `src/app/(app)/`. Its layout checks the session once and holds the menu, and its `not-found.tsx` and `error.tsx` keep the menu. The check is only a friendly redirect: RLS protects the data, and every Server Action uses the user's own session. An address without a page is caught by `[...missing]`, so its answer has the menu too.

`/` shows the latest search, the latest run and the list of vacancies, `/vacancies/[id]` one vacancy. Both are Server Components in an inner group, `(vacancies)/`, and share its layout, which holds the list. The browser therefore keeps the list, with its scroll position, while the vacancy beside it changes. The list can be older than the open vacancy until the page is reloaded or the user changes something: each action loads the layout again.

- **Reading** happens in `src/lib/vacancies/read.ts`, with the user's session and under RLS. Every failure is thrown and ends in `src/app/(app)/error.tsx`, so it never looks like an empty list. That file stands above the inner group, because an error page does not catch errors of the layout beside it. `src/app/error.tsx` remains for failures of the shared layout itself.
- **Two states are derived**, because nothing in the database changes when a claim expires: a running run without a valid claim, and a vacancy whose claim has expired, are shown as stalled.
- **Evidence is looked up.** An analysis holds only ids. An id without a confirmed profile item is shown as no longer available.
- **Evidence lines are measured in the browser.** The server sends the boxes as HTML with the facts also listed inside each match. `evidence.tsx` measures the boxes, writes the lines as SVG attributes, and repeats this when a `ResizeObserver` reports a change.
- **Text from vacancies and from Claude is plain text.** React escapes it, nothing turns it into markup or links, and an address becomes a link only if it is `http` or `https`, with the real host in its text.
- **Tags are removed from the text of a vacancy, but only harmless ones.** Sources deliver HTML. `readableText` in `src/lib/vacancies/source-text.ts` returns plain text without known formatting tags that have no attributes, and decodes entities. Comments, other tags, tags with attributes and entities of invisible characters stay visible, because Claude reads them too. The stored text does not change.
- **Invisible characters are counted when the page is shown.** `countInvisible` in the same file finds tag characters, direction controls, zero-width characters and others that hide text, and leaves out those that emoji and some scripts need. The page warns and removes nothing.
- **A foreign id answers like an unknown one.** RLS hides the row, so the code cannot tell them apart either.

The list has the vacancies without a decision first, then Later, Applied and Not for me. The last two are closed `<details>`, and one opens by itself for the vacancy that the page shows. The home page shows the first vacancy of the list, which changes with a decision, so a decision there leads to the page of the vacancy.

`/vacancies/new` is the form for an own vacancy. `src/lib/vacancies/schema.ts` has its rules and those of a decision, which the database repeats, and `actions.ts` the three Server Actions.

`/vacancies/criteria` holds the one form with what the user is looking for. `src/lib/search/` has its Zod schema, which repeats the rules of `save_search_criteria`, and the action. The page is reached from the latest search, not from the menu.

`/connections` reads the connected applications from Supabase Auth and the time of the latest run from the database. It says when the list could not be loaded instead of showing no connection.

`/settings` stores theme and motion in two cookies through a Server Action. The root layout reads them on each request and sets `data-theme` and `data-motion` on `<html>`, so the first paint is already right. A cookie can hold any text, so only the known words get through; anything else counts as the setting of the device. The cookies hold nothing about the user.

`tests/browser/results.spec.ts` covers all states, two color settings, narrow and wide screens, and the keyboard. Beside it, `search.spec.ts` covers the criteria, the latest search and what the page of a found vacancy adds, `decisions.spec.ts` decisions, own vacancies and new analyses, `app-shell.spec.ts` the menu and connections, `appearance.spec.ts` theme and motion, `evidence.spec.ts` the lines, and `accessibility.spec.ts` checks every page with axe.

## Data model (prototype)

| Table | Holds |
| --- | --- |
| `profile_items` | One fact per row: experience, project, skill, education, language; its period in whole months, and when the user confirmed it. Unconfirmed facts are not evidence |
| `search_criteria` | One row per user: roles, work formats, place, pay, what to avoid |
| `searches` | Trigger, start time, how many vacancies were added, how often Djinni was searched |
| `vacancies` | Title, company, place and pay if known (an older row can have an empty company), description, source, URL and its key for comparison, the search that added it, status, claim and its expiry, attempts, refused saves, the decision with its reason and time |
| `analyses` | Matches with evidence, gaps, uncertainties, recommendation |
| `runs` | Trigger, start and finish time, state, counts |

All six have an owner and RLS. Claude reports the trigger type itself, so treat it as informational.

Saving a fact confirms it. `confirmed_at` moves only when the content changed or the fact was unconfirmed, so a value later than the start of a run means that the fact was edited since. The page of a vacancy compares the two and says so beside the evidence; the old text is not kept.

Isolation has three parts:

- **Grants** decide whether a role can use a table. Signed-in users can read all six tables and write to none. Signed-out visitors have no access.
- **RLS policies** decide which rows are visible and writable.
- **Foreign keys include the owner**, for example `(vacancy_id, user_id)`. Foreign key checks ignore RLS, so without this an analysis could point to another user's vacancy.

Everything in a browser is public, including the publishable key and the user's own token, so users can always call the database API directly. The only way to write is therefore through twelve Postgres functions that enforce the rules themselves: `claim_vacancies`, `save_analysis` and `refuse_analysis` for analyses, `start_search`, `count_djinni_call` and `add_vacancy` for the search, `save_profile_item` and `delete_profile_item` for facts, `save_search_criteria`, and `decide_vacancy`, `request_analysis` and `add_own_vacancy` for the decisions of the user. Each succeeds or fails as a whole.

The functions are `security definer` and belong to four roles, `analysis_writer`, `vacancy_finder`, `vacancy_keeper` and `profile_writer`. None can log in or bypass RLS, so a forgotten filter cannot reach another user's rows. The usual owner, `postgres`, does bypass RLS and must never own such a function. All four read what the user can read and may write:

| Table | `analysis_writer` | `vacancy_finder` | `vacancy_keeper` | `profile_writer` |
| --- | --- | --- | --- | --- |
| `runs` | Insert a run; update its status, counts of analyzed and failed vacancies, and finish time | Nothing | Nothing | Nothing |
| `vacancies` | Update the status, claim, attempts and refused saves | Insert only | Insert; update the decision, the status and the attempts | Nothing |
| `analyses` | Insert, or replace the contents | Nothing | Nothing | Nothing |
| `searches` | Nothing | Insert; update the counts of added vacancies and of calls to Djinni | Nothing | Nothing |
| `search_criteria` | Nothing | Nothing | Nothing | Insert, update |
| `profile_items` | Nothing | Nothing | Nothing | Insert, update the content and confirmation, delete |

There are several roles so that a mistake in the code that handles text influenced by vacancies cannot change the evidence it is checked against, or what the user is looking for. Nothing but facts can be deleted. Only signed-in users can call the functions, which take the user from the token, never from an argument.

`add_vacancy` and `add_own_vacancy` handle one call at a time for each user, with the same advisory lock. Otherwise two calls at the same moment could both find nothing known and both store the vacancy. The key of the address also has a unique index.

**Connected applications cannot change facts or criteria, and cannot decide.** Claude's token can call the database past the MCP tools, so the absence of a tool is not enough. Supabase Auth adds the claim `client_id` to every token of an application, also a renewed one, and never to a website session. The functions of `profile_writer` and `vacancy_keeper` refuse a token with this claim, and the write policies of both roles refuse it again. The policy for reading shows such a token confirmed facts only.

`tests/rls.test.ts` checks reading and refused writes through the public API, as two different users. `tests/writer-role.test.ts` checks the limits of all four roles and of every `security definer` function, `tests/analysis-run.test.ts`, `tests/vacancy-search.test.ts`, `tests/decisions.test.ts` and `tests/profile.test.ts` cover the functions, also when called directly with invalid data or with the token of an application, and `tests/mcp.test.ts` calls the tools through a real MCP client. `tests/djinni.test.ts` covers the feed with a server on the same machine in place of Djinni; no test asks the real one.

## Access

- The UI uses Supabase Auth. Registration is closed, on the site and in Auth itself: the maintainer creates accounts. Every failed sign-in gets the same message, whether or not the account exists.
- The MCP endpoint, `/api/mcp`, accepts only a valid Supabase access token of a user. Without one it answers 401 and does not redirect to the login page; the website's session cookie is not enough. Tools run with the user's token, so RLS applies to them too.
- Local clients use a real token of a seeded user. `.mcp.json` runs `scripts/mcp-local-headers.mjs`, which signs in and prints the header, and refuses a Supabase URL that is not local. The endpoint has no development bypass, so there is nothing to switch off when it is deployed.
- Claude gets its token from the Supabase OAuth 2.1 server, see below.
- The service role is not used by MCP tools.
- The endpoint refuses subscriptions. The tools never change while a client is connected, and an open stream would hold a serverless function until it times out.

### Connecting Claude

```text
Claude → /api/mcp                  401 with a pointer to the discovery document
       → discovery document        names this endpoint and the sign-in service (Supabase Auth)
       → Supabase Auth             checks the client and its return address
           → /oauth/consent        the user signs in and approves
       → Supabase Auth             exchanges the code for a token that lasts one hour, renewable
       → /api/mcp                  works as the user, under RLS
```

- **Known clients only.** The maintainer registers Claude in advance. Applications cannot register themselves, and Auth returns only to a registered address.
- **Approval is a click, always.** For an application that was approved before, Auth issues a code as soon as the page asks about the request. JobPilot does not forward it by itself, because someone else could have sent the link. The user has to continue.
- **The public address is configuration.** The discovery document takes it from Vercel's system variables, never from the Host header.
- **Sign-in carries an id, not an address.** The page remembers only which request is waiting, so a link cannot send the user elsewhere.
- **A token is a full session for data, not for the account.** It can read everything the user can except unconfirmed facts, also past the MCP tools. Auth refuses it on every endpoint that changes the account, approves applications or manages connections, tested with Auth v2.200.0 in `tests/account-access.test.ts`.
- **Disconnecting** ends the renewal at once. A token that was already issued works until it expires, at most one hour.

### Page protection

`src/proxy.ts` gives every page a content security policy with a new nonce, so an injected script does not run. No page can therefore be built in advance. The other headers, against embedding, content guessing and leaking addresses, come from `next.config.ts`. A deployed environment also has one Vercel rule that limits requests to `/login` and `/api/mcp`.

Sign-in runs on the server, so Supabase sees Vercel's address instead of the visitor's. Its own limit for sign-in attempts is therefore shared by all visitors of the site.

## Environments

| Environment | App | Supabase | Data |
| --- | --- | --- | --- |
| Local | Developer machine | Standard local stack in Docker | Fictional |
| Staging | Vercel project `staging` | Free project 1 | Fictional |
| Production | Vercel project `production` | Free project 2 | Real |

Production is created just before the first real use, in milestone 2, step 6. Until then there are only local and staging.

### Local

The standard Supabase stack runs in Docker through its CLI, with all default services, including Studio for browsing the database.

```sh
supabase start
```

Plain Postgres is not enough: sign-in, `auth.uid()` and the roles behind RLS come from Supabase, so isolation tests need the real thing.

### Staging

Staging is a separate Vercel project, not a preview deployment. On Hobby, custom environments are not available, previews are protected by a Vercel login by default, and cron runs only on production deployments. Claude needs a stable public address.

Each environment has its own database, auth settings, secrets and Claude connector. Real data is never copied to staging. The local users have a public password, so they exist only in `supabase/users.sql`; staging loads `supabase/data.sql` for two users that the maintainer creates.

### Promotion

```text
task branch → PR → staging (deploys to staging) → PR → main (deploys to production)
```

`main` is production. Merge `staging` into `main` with a merge commit, not a squash, so the two branches do not drift apart. An urgent fix made on `main` is merged back into `staging`.

Vercel deploys code only, and only from the branch `staging` (`vercel.json`). GitHub Actions applies new migrations to staging after the checks pass. The two run independently, so each migration must also work with the previous version of the code. A pull request tests its migrations on a database that was built from the base branch and already holds data.

After each deploy, `scripts/check-deployment.mjs` checks from outside that the public settings are still right: no registration, the discovery document, the headers. [Staging setup](staging-setup.md) lists all settings.

Database migrations follow the same path: local, staging, then production. A migration that has reached staging is never edited; a new one is added. CI refuses such an edit, and a Claude Code hook (`.claude/settings.json`) stops an agent before it makes one.

## Prompt injection

A vacancy can contain text aimed at the agent. Defenses:

- narrow tools with no destructive actions. Only the words of `search_djinni` leave JobPilot, at most three short ones, and only to Djinni;
- vacancy text returned in clearly marked data fields;
- two separate runs: the search meets strangers' texts and another server but not the profile, the analysis the profile but no other server. This is a matter of setup and guidance, JobPilot cannot enforce it;
- texts of Djinni stored without passing through Claude, and for other sources guidance to copy suspicious passages unchanged, so that the user sees what Claude read;
- a page that shows hidden instructions as text and announces invisible characters;
- server-side validation of everything written;
- setup guidance to disable unrelated connectors for the scheduled task, because JobPilot cannot limit tools it does not own.

This reduces the damage; it does not make injection impossible.

## Canva

JobPilot does not integrate with Canva. The user's Claude has both connectors: it reads approved edits from JobPilot, edits a copy in Canva, and saves the link back.

A manual test on 2026-12-28 with a one-page CV confirmed that copying, editing and PDF export keep the design and selectable text. It also showed that a longer line closed the gap to the next block without any warning from Canva. The agent must therefore compare block heights before and after an edit, and shorten the text if a block grew.

## Platform facts

Checked on 2026-12-28 against documentation, not yet in practice.

| Fact | Source |
| --- | --- |
| Claude cloud scheduled tasks need Pro or higher, can use connectors, and are in research preview | [Claude Code docs](https://code.claude.com/docs/en/routines) |
| Vercel Hobby cron runs once a day, at any point within the chosen hour | [Vercel docs](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| Vercel cron runs only on production deployments | [Vercel docs](https://vercel.com/docs/cron-jobs/manage-cron-jobs) |
| Vercel custom environments need Pro; by default previews are protected and production domains are public | [Environments](https://vercel.com/docs/deployments/environments), [Protection](https://vercel.com/docs/deployment-protection) |
| Supabase Free allows two active projects, includes the OAuth server, and pauses projects after a week of inactivity | [Pricing](https://supabase.com/pricing), [OAuth server](https://supabase.com/docs/guides/auth/oauth-server) |
| `supabase start` runs all services by default and needs a Docker-compatible runtime | [CLI reference](https://supabase.com/docs/reference/cli/supabase-start), [Local development](https://supabase.com/docs/guides/local-development) |
| Djinni serves a public RSS feed with full descriptions and no company, place or pay; it holds at most 100 vacancies. `all_keywords` and `employment` filter it, unknown filters are ignored | [Feed](https://djinni.co/jobs/rss/), fetched directly on 2027-01-02 |

Still to confirm in step 3 of the prototype: linking one repository to two Vercel projects, each with its own production branch.
