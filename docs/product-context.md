# Product context

Last updated: 2027-01-01

## What JobPilot AI is

One workspace for a job search: collect vacancies, see how each one fits, decide what to change in the CV, and track applications. It is open source, non-commercial, and built first for its maintainer, with other users able to register.

It is also a learning project: a practical way to understand how agents are triggered, given tools, limited, and delivered to users.

## How AI works in the product

JobPilot does not run AI itself. Each user connects their own Claude to JobPilot through MCP. Their Claude reads the profile and new vacancies, analyzes them, and saves the results back. The user sees everything in the JobPilot UI.

- Analysis uses the user's own Claude subscription and its limits.
- It can run on a schedule set in Claude, or whenever the user starts it.
- Without a connected assistant, JobPilot still works for manual tracking.

## Main workflow

1. The user signs up and fills in a profile, or gives a CV to their Claude and confirms the facts it proposes.
2. JobPilot collects vacancies on a schedule, on demand, or by manual import.
3. The user's Claude analyzes the new ones and saves the results.
4. The user reviews matches, gaps and CV suggestions, and accepts or rejects each suggestion.
5. If useful, a tailored CV copy is prepared.
6. The user applies on the job platform and tracks the status in JobPilot.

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

- Manual import always works.
- Djinni is the first provider, through its public RSS feed, once its support has confirmed that this use is fine.

### Applications

Submission is manual. Assisted or automatic submission may be considered later, only on platforms that permit it.

### Transparency

- The UI states what is stored, and shows which assistant read or wrote what, and when.
- Users can export and permanently delete their data, and revoke the assistant's access.
- Open source alone does not prove privacy: whoever operates an instance can technically read its database. Say this plainly and support self-hosting.

## Out of scope for the first version

Automatic applications or outreach, billing, teams and roles, several job platforms at once, desktop apps, and a match score.

## Open questions

- Does Djinni allow this use of the RSS feed? Its [terms](https://djinni.co/terms-of-use) do not mention the feed or the reuse of vacancies, and `robots.txt` does not block it (checked 2027-01-01). Djinni also has its own MCP server for assistants, which could replace the feed. The maintainer asked their support on 2027-01-01 whether vacancies may be stored in JobPilot.
- Which other assistants can be supported? Only Claude is targeted for now.
