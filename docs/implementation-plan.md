# Implementation plan

Last updated: 2026-12-30

**Status:** milestone 1, steps 1 and 2 are done, and direct database writes are closed. Step 3 is in progress: the code is ready, the hosted services are being set up by [this guide](staging-setup.md). See `openspec/changes/add-staging/`.

## Milestone 1: prototype

**Goal:** prove that a user's own Claude can take vacancies from JobPilot on a schedule and that the results appear on the site. The whole product depends on this, so it comes before any other feature.

| Step | Result | What it teaches |
| --- | --- | --- |
| 1. Foundation | Next.js app, standard local Supabase in Docker, sign-in, four tables with RLS, fictional seed data | Isolation that also covers agents |
| 2. Local MCP | Three tools called from Claude Code | How an agent sees and calls tools |
| 3. Staging | Staging environment on Vercel and Supabase with automatic deploys, connected to Claude through OAuth, daily schedule | Remote access and scheduled activation |
| 4. Results page | One plain page: vacancies, analysis, run state | Delivering agent output to a user |
| 5. Manual run | Five test vacancies analyzed, including one clear mismatch and one with a hidden instruction | Agent behavior, validation, injection |

Step 3 carries the most risk, so it comes as soon as there are tools to connect: OAuth and scheduling have only been checked in documentation. If scheduling fails, manual runs remain and the plan is reviewed before milestone 2.

### Before step 3 goes public

Registration is closed on staging, so its open items moved to the public release.

- [x] The sign-in form shows its own messages, not the raw ones from Supabase.
- [x] Registration is limited: it is closed, and the maintainer creates the accounts.
- [ ] Requests to `/api/mcp` and to sign-in are rate limited.
- [x] Security headers are set: a content security policy and no embedding in other sites.
- [x] The hosted Supabase accepts the `analysis_writer` role.
- [x] CI applies new migrations to a database that already holds data.
- [ ] CI checks staging after each deploy. The check is written and waits for the hosted environment.

### Acceptance criteria

- [ ] A scheduled run completes while the maintainer's computer is off.
- [ ] A second run does not analyze the same vacancies again.
- [ ] An interrupted run returns its vacancies to the queue.
- [ ] Every match points to a real profile item.
- [ ] A second test user cannot see the first user's data, in the UI or through MCP.
- [ ] The hidden instruction in the test vacancy has no effect.

### Needed from the maintainer

- GitHub access with push rights to the repository
- Docker running locally (step 1)
- Free Supabase and Vercel accounts, with room for one Supabase project now and a second one for production later (step 3)
- A Claude plan that includes cloud scheduled tasks (Pro or higher)

## Later milestones

Order may change after the prototype.

2. **Profile and vacancies:** profile editing, CV import with confirmation, manual vacancy import, Djinni RSS after its terms are confirmed, daily collection and a `Refresh jobs` button.
3. **Usable product:** design system, app shell, filtering, and a `Connect your AI` guide that shows live connection status.
4. **CV tailoring:** suggestions with accept and reject, ready-to-copy text, Canva copy, PDF from a JobPilot template.
5. **Applications:** statuses, notes and linked CV versions, with manual submission.
6. **Public release:** production environment, `main` as the default branch on GitHub again (it is `staging` for now, because CodeQL and Dependabot follow the default branch and `main` has no code yet), export and deletion, activity log, self-hosting guide, production checks.

   Before registration opens:
   - sign-in and account creation are separate modes, and account creation uses `autoComplete="new-password"`, so that password managers offer a new password;
   - account creation responds the same way for new and already registered emails, so that nobody can find out who uses JobPilot. Test this against the hosted Auth service: turning on email confirmation alone does not prove it;
   - accounts need a confirmed email, sent through an own mail service, and registration has bot protection.

## Coding-agent skills

A skill is added to `.claude/skills/` only after it has been read in full.

| Skill | For | State |
| --- | --- | --- |
| `supabase`, `supabase-postgres-best-practices` | Migrations, RLS and auth | Added, copied from [supabase/agent-skills](https://github.com/supabase/agent-skills) at `c9be0e9` without changelogs |
| `ponytail` | Writing the smallest complete change | Added, copied from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) 5.4.0 at `c018488`. Only the skill: the plugin also runs its own code in every session |
| `openspec-*` | Proposing, implementing and archiving changes | Added by `openspec init` |
| `vercel-react-best-practices` | Writing and reviewing React and Next.js code | Before step 4 |
| `web-design-guidelines` | Reviewing finished UI | With the first designed UI |

## OpenSpec trial

Starts with milestone 1, step 2 (local MCP). Step 1 is built without it.

- Installed as a pinned development dependency (2.5.0). `openspec init` added `openspec/` and seven skills, all read before adding them, and changed no existing files.
- `openspec/` holds the exact behavior of features and the tasks of the current change. `docs/` keeps product decisions, architecture and milestone order. Do not repeat one in the other.
- The main session writes proposals and archives changes. Sub-sessions only implement them.
- Small fixes, styling and documentation skip OpenSpec.
- After step 2, decide whether to keep it. Remove it if the files did not help the review or the work.
