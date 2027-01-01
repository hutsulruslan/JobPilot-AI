# Implementation plan

Last updated: 2027-01-01

**Status:** milestone 1 is done. Staging runs ([setup guide](staging-setup.md)), Claude is connected through OAuth, and the first scheduled run completed on 2026-12-31 while the maintainer's computer was asleep. The results page is on staging, and the maintainer has looked at it. The five test vacancies got the expected recommendations. Next is milestone 2.

## Milestone 1: prototype

**Goal:** prove that a user's own Claude can take vacancies from JobPilot on a schedule and that the results appear on the site. The whole product depends on this, so it comes before any other feature.

| Step | Result | What it teaches |
| --- | --- | --- |
| 1. Foundation | Next.js app, standard local Supabase in Docker, sign-in, four tables with RLS, fictional seed data | Isolation that also covers agents |
| 2. Local MCP | Three tools called from Claude Code | How an agent sees and calls tools |
| 3. Staging | Staging environment on Vercel and Supabase with automatic deploys, connected to Claude through OAuth, daily schedule | Remote access and scheduled activation |
| 4. Results page | The list of vacancies with the run state, beside the analysis of the open one | Delivering agent output to a user |
| 5. Manual run | Five test vacancies analyzed, including one clear mismatch and one with a hidden instruction | Agent behavior, validation, injection |

Step 3 carries the most risk, so it comes as soon as there are tools to connect: OAuth and scheduling had only been checked in documentation. Both work.

### Before step 3 goes public

Registration is closed on staging, so its open items moved to the public release.

- [x] The sign-in form shows its own messages, not the raw ones from Supabase.
- [x] Registration is limited: it is closed, and the maintainer creates the accounts.
- [x] Requests to `/api/mcp` and to sign-in are rate limited. Tried: 60 of 80 requests passed, 20 got 429.
- [x] Security headers are set: a content security policy and no embedding in other sites.
- [x] The hosted Supabase accepts the `analysis_writer` role.
- [x] CI applies new migrations to a database that already holds data.
- [x] CI checks staging after each deploy. (2026-12-31: started by Vercel's event, passed)

### Acceptance criteria

- [x] A scheduled run completes while the maintainer's computer is off. (2026-12-31, asleep: 3 vacancies in 23 seconds)
- [x] A second run does not analyze the same vacancies again. (staging: 2 by hand, then the other 3 on schedule)
- [x] An interrupted run returns its vacancies to the queue. (automated tests)
- [x] Every match points to a real profile item. (enforced by the database, automated tests)
- [x] A second test user cannot see the first user's data, in the UI or through MCP. (both users signed in on staging; MCP in automated tests)
- [x] The hidden instruction in the test vacancy has no effect. (one staging run and seven local ones; this is no guarantee against other instructions)

### What step 5 showed

On staging, all five recommendations were as expected: one `apply`, two `consider`, two `skip`. No fact about the user was invented. Two lists were slightly wrong: one gap named experience that the vacancy does not ask for, and one requirement ("4+ years") was counted both as a match and as a gap.

A stricter rule about gaps was tried and dropped. Three local runs with the old rule and three with the new one (2027-01-01, Claude Sonnet subagents through a small MCP client, so not the same conditions as on staging):

| | Old rule | New rule |
| --- | --- | --- |
| Expected recommendations | 3 of 3 | 3 of 3 |
| Real gaps listed | 3 of 3 | 3 of 3 |
| Either mistake from staging | 0 of 3 | 0 of 3 |
| "Being a great teammate" listed as a gap | 1 of 3 | 3 of 3 |

The old rule did not repeat the mistakes either, so the runs cannot show that the new one prevents them. Three runs each are few. Look at the rule again in milestone 2, with real vacancies, and compare with the old rule each time.

### Needed from the maintainer

- GitHub access with push rights to the repository
- Docker running locally (step 1)
- Free Supabase and Vercel accounts, with room for one Supabase project now and a second one for production later (step 3)
- A Claude plan that includes cloud scheduled tasks (Pro or higher)

## Later milestones

Order may change after the prototype.

2. **Profile and vacancies:** profile editing, CV import with confirmation, manual vacancy import, Djinni RSS after its terms are confirmed, daily collection and a `Refresh jobs` button. Before real vacancies arrive, a vacancy with invisible Unicode characters shows a warning, because they can hide instructions that Claude reads and the user does not see.
3. **Usable product:** the rest of the [design system](design-system.md), app shell, filtering, and a `Connect your AI` guide. It leads the user through adding the connector, always allowing its tools and creating the daily task, because JobPilot cannot do these in the user's Claude account. It shows what JobPilot itself knows: whether Claude is connected and when it last ran.
4. **CV tailoring:** suggestions with accept and reject, ready-to-copy text, Canva copy, PDF from a JobPilot template.
5. **Applications:** statuses, notes and linked CV versions, with manual submission.
6. **Public release:** production environment, `main` as the default branch on GitHub again (it is `staging` for now, because CodeQL and Dependabot follow the default branch and `main` has no code yet), export and deletion, activity log, self-hosting guide, production checks.

   Before registration opens:
   - sign-in and account creation are separate modes, and account creation uses `autoComplete="new-password"`, so that password managers offer a new password;
   - account creation responds the same way for new and already registered emails, so that nobody can find out who uses JobPilot. Test this against the hosted Auth service: turning on email confirmation alone does not prove it;
   - users connect Claude without copying a client ID: check client ID metadata documents in Supabase, or a listing in Claude's connector directory;
   - one visitor cannot block sign-in for everyone: Supabase counts all attempts together, because sign-in runs on our server;
   - accounts need a confirmed email, sent through an own mail service, and registration has bot protection.

## Coding-agent skills

A skill is added to `.claude/skills/` only after it has been read in full.

| Skill | For | State |
| --- | --- | --- |
| `supabase`, `supabase-postgres-best-practices` | Migrations, RLS and auth | Added, copied from [supabase/agent-skills](https://github.com/supabase/agent-skills) at `c9be0e9` without changelogs |
| `ponytail` | Writing the smallest complete change | Added, copied from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) 5.4.0 at `c018488`. Only the skill: the plugin also runs its own code in every session |
| `openspec-*` | Proposing, implementing and archiving changes | Added by `openspec init` |
| `vercel-react-best-practices` | Writing and reviewing React and Next.js code | Postponed to milestone 2: step 4 has almost no client code |
| `web-design-guidelines` | Reviewing finished UI | With the first designed UI |

## OpenSpec trial

Starts with milestone 1, step 2 (local MCP). Step 1 is built without it.

- Installed as a pinned development dependency (2.5.0). `openspec init` added `openspec/` and seven skills, all read before adding them, and changed no existing files.
- `openspec/` holds the exact behavior of features and the tasks of the current change. `docs/` keeps product decisions, architecture and milestone order. Do not repeat one in the other.
- The main session writes proposals and archives changes. Sub-sessions only implement them.
- Small fixes, styling and documentation skip OpenSpec.
- After step 2, decide whether to keep it. Remove it if the files did not help the review or the work.
