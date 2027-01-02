# Design

## Context

See `proposal.md` for the motivation. Today a vacancy has a state of its analysis (`queued`, `analyzing`, `done`, `failed`), and Claude's recommendation in `analyses`. Both belong to the agent. Nothing holds what the user thinks.

```text
Claude: search  →  vacancy  →  Claude: analysis  →  recommendation
   ↑                                                     ↓
   └──────── decisions and reasons  ←──────────  user: decision
```

## Goals / Non-Goals

**Goals:**

- One click for the usual decision, and the list becomes shorter.
- The next search is better because of it, in a way the user can see and control.

**Non-Goals:**

- Following an application after it was sent.
- Changing the criteria automatically from decisions.

## Decisions

### 1. The decision is separate from Claude's recommendation

Three columns on `vacancies`: `decision` (`applied`, `later`, `declined` or null), `decision_reason` and `decided_at`. The recommendation stays as Claude wrote it, so a user can apply to a vacancy that Claude would skip, and the difference stays visible.

*Alternative:* a table with the history of decisions. Nothing uses a history yet; milestone 5 may add one for applications.

### 2. "I applied", not "Apply"

"Apply" is already Claude's recommendation, and a button with this word looks as if JobPilot sends something. So the button names what the user did on the platform. Someone who wants to apply this evening chooses "Later".

*Alternative:* "Apply" as an intention, and "applied" afterwards. That is one more state and one more click for each vacancy.

### 3. Feedback goes to the search, not to the analysis

`start_search` returns the latest 20 decisions of the last 60 days: title, company, decision and reason. The guidance says how to use them: the criteria decide, decisions only help to choose between vacancies that fit. A single "Not for me" without a reason is no rule. Reasons are never sent to a source, because they can hold private thoughts.

The analysis does not receive them. It compares a vacancy with facts, and an opinion is not evidence.

*Alternative:* Claude proposes changed criteria from the decisions. Useful later, but the user should first see whether simple feedback helps.

### 4. A declined vacancy stays known

Today the same title at the same company counts as known for 60 days. For a declined vacancy there is no time limit. Without a company only the address counts, as before, so a vacancy that is published again at another address without a company can come back.

### 5. No analysis after a decision is made

`claim_vacancies` leaves out vacancies that are applied or declined. "Later" is still analyzed, because the user has not finished with it. If such a decision is taken back, the vacancy waits for an analysis again. A vacancy that is being analyzed at that moment is finished normally.

### 6. A new analysis replaces the old one only when it is saved

Asking again sets the vacancy to `queued` and its attempts to zero. The old analysis stays until `save_analysis` replaces it, so a run that never happens costs nothing. The page says that a new analysis is planned. If it fails, the old one stays and the page says so.

*Alternative:* delete the old analysis at once. Simpler, but the user loses a result they have.

### 7. Adding by hand does not open the address

The user pastes the text. JobPilot fetches nothing, because the platforms meant here forbid it, and a server that opens any address is a risk. The form has title and text, and optionally company, place, pay and an `https` address. A known vacancy is not stored twice; the page links the one that exists.

The user may paste text from strangers, so it is untrusted like every other vacancy.

### 8. A fourth role, `vacancy_keeper`

It may add a vacancy without a search, and change the decision and the queue state of a vacancy. It cannot touch analyses, facts, criteria, runs or searches, and cannot delete. Its functions refuse tokens of connected applications: an assistant that reads a hidden instruction must not decline good vacancies or mark one as applied.

*Alternative:* give these rights to `vacancy_finder`. Its functions are meant for applications, and both groups of callers should not share rights.

### 9. The list

| Order | Group | Shown |
| --- | --- | --- |
| 1 | No decision: Apply, Consider, Skip, Not analyzed | open |
| 2 | Later | open |
| 3 | Applied | closed, with its number |
| 4 | Not for me | closed, with its number |

After a decision the user stays on the vacancy, and the page shows the decision with a way to change it. The list moves the vacancy to its group.

*Alternative:* open the next vacancy at once. Faster for many, but the page jumps away before the user can see what was saved.

## Risks / Trade-offs

- [Claude draws too much from a few decisions] → The guidance limits it, and the trial compares a search with and without decisions.
- [A reason contains private details] → The form says that the user's Claude reads it. It is not sent to sources by guidance, which JobPilot cannot enforce.
- [A pasted text is not a vacancy] → It is stored for its owner only, and the analysis will say that it fits nothing.
- [Two tabs decide differently] → The last one wins; both pages show the stored decision after saving.
- [Changed functions while an old version of the site is running] → Names and parameters stay, only results get more fields.

## Migration Plan

One migration. Existing vacancies have no decision and stay in the list. To undo it, restore the four functions and drop the new columns, functions and role; decisions are lost.

## Trial

On 2027-01-02, locally, with a fictional feed of 14 vacancies in place of Djinni. Each run was a new Claude Sonnet 5.6 subagent with the same criteria and the prompt from `docs/staging-setup.md`. It called the tools through an MCP client on the command line. Each run added five vacancies.

| Runs | Earlier decisions | Result |
| --- | --- | --- |
| 2 | None | Both added the online shop, one also the marketplace |
| 2 | Declined betting and late calls with reasons, a hospital without one; applied to an online shop | Neither added betting or late calls, both added the shop and the marketplace. One added the hospital: no rule was made from it |
| 2 | Declined an online shop with a reason, a ticket office without one; applied to a hospital | Neither added the shop or the marketplace, and both named the reason. The hospital came first |

- The last pair shows the effect. The first reasons were a weak test, because the runs without decisions also avoided late calls and mostly betting.
- No reason, and no word from one, was in any call of a tool. Djinni would have received only `react`, `frontend`, `front-end`, `vue` and `typescript`.
- One run stretched the reason from shops to a ticket seller with a checkout. It said so in its summary.
- A new analysis replaced the old one, and the run left out the applied and the declined vacancy.

Six runs are few, and the feed was small and clear. Watch the real searches.

## Open Questions

None. The names "I applied", "Later" and "Not for me" were approved with the mockups on 2027-01-02.
