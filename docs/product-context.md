# Product context

Last updated: 2027-01-01

## What JobPilot AI is

An agent that looks for suitable vacancies and analyzes them every day, and one place where the user sees the good ones and decides where to apply. It is open source, non-commercial, and built first for its maintainer, with other users able to register.

It is also a learning project: a practical way to understand how agents are triggered, given tools, limited, and delivered to users.

## How AI works in the product

JobPilot does not run AI itself. Each user connects their own Claude to JobPilot and to job sources through MCP. Claude is the agent, JobPilot gives it what it lacks on its own:

- **criteria:** what the user is looking for;
- **memory:** which vacancies are already known, and what the user decided about them;
- **proof:** no match is stored without a fact that the user confirmed.


- Search and analysis use the user's own Claude subscription and its limits.
- They can run on a schedule set in Claude, or whenever the user starts it.
- Without a connected assistant, JobPilot still works for manual tracking.

## Main workflow

1. The user signs up and fills in a profile, or gives a CV to their Claude and confirms the facts it proposes.
2. The user says what they are looking for: roles, work format, place, pay, and what to avoid.
3. Every day the user's Claude searches the connected sources and adds the few most promising new vacancies to JobPilot.
4. Claude compares them with the confirmed facts and saves recommendations, matches and gaps.
5. The user opens JobPilot, sees the good ones first, and decides: apply, later or no. The next search takes this into account.
6. If useful, a tailored CV copy is prepared from suggestions that the user accepted.
7. The user applies on the job platform and tracks the status in JobPilot.

## Decisions

### Analysis

- Show "requirement, evidence from the profile, gap". No match percentage.
- Every match points to a confirmed profile item. Missing skills are shown as gaps and never added to a CV.
- Vacancies belong to the user who imported them. There is no shared vacancy pool.

### CV tailoring

| Situation | Behavior |
| --- | --- |
| The CV already fits | Change nothing, say so and explain why |
| Useful edits exist | Propose them; prepare a copy only after approval |
| Template with placeholders | Fill a copy from the profile |
| Data for a placeholder is missing | Ask the user |

Two outputs, both needed:

- **Text and PDF:** ready-to-copy text, later a PDF in a JobPilot template. Works for everyone.
- **Canva:** the user's Claude, connected to the user's Canva, edits a copy of their template and exports a PDF. The original is never changed.

### Vacancy sources

- The user's Claude searches, through MCP servers that the job platforms offer themselves. JobPilot does not scrape and has no collector of its own.
- Jobicy is the first source: its MCP server needs no account, has only reading tools, and its terms allow storing vacancies and analyzing them with AI.
- A source is added after its terms and its tools have been checked. Sources with tools that act for the user need extra care, see [Architecture](architecture.md#prompt-injection).
- The user can always add a vacancy by hand.

| Source | Access | State on 2027-01-01 |
| --- | --- | --- |
| [Jobicy](https://jobicy.com/jobs-rss-feed) | MCP, 15 reading tools, no key | First |
| [Startup Jobs](https://startup.jobs/mcp) | MCP, reading tools, no key | Next, its API terms could not be read yet |
| Djinni | [RSS feed](https://djinni.co/jobs/rss/), recommended by its support, at most 50 requests a minute. Its MCP server is not used, because it can also apply and write messages | Second, JobPilot reads it when Claude asks |
| [Himalayas](https://himalayas.app/api) | MCP, allows personal agents, but has many tools that change an account | Later |
| Greenhouse, Lever, Ashby | Open API for each company | Later, to follow chosen companies |
| [DOU](https://dou.ua/legal/), [LinkedIn](https://www.linkedin.com/legal/user-agreement) | Their terms forbid automated collection | By hand only |

### Applications

Submission is manual. Assisted or automatic submission may be considered later, only on platforms that permit it.

### Transparency

- The UI states what is stored, and shows which assistant read or wrote what, and when.
- Users can export and permanently delete their data, and revoke the assistant's access.
- Open source alone does not prove privacy: whoever operates an instance can technically read its database. Say this plainly and support self-hosting.

## Out of scope for the first version

Automatic applications or outreach, billing, teams and roles, desktop apps, and a match score.

## Open questions

- May full texts from Djinni be stored when JobPilot has other users? Its [terms](https://djinni.co/terms-of-use) do not say, and the answer of its support recommends the feed without mentioning storage.
- Which other assistants can be supported? Only Claude is targeted for now.
