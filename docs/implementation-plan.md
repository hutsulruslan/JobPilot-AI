# Implementation plan

Last updated: 2026-12-28

**Status:** planning. No code yet. Next: agree on milestone 1, step 1.

## Milestone 1: prototype

**Goal:** prove that a user's own Claude can take vacancies from JobPilot on a schedule and that the results appear on the site. The whole product depends on this, so it comes before any other feature.

| Step | Result | What it teaches |
| --- | --- | --- |
| 1. Foundation | Next.js app, standard local Supabase in Docker, sign-in, four tables with RLS, fictional seed data | Isolation that also covers agents |
| 2. Local MCP | Three tools called from Claude Code | How an agent sees and calls tools |
| 3. Results page | One plain page: vacancies, analysis, run state | Delivering agent output to a user |
| 4. Manual run | Five test vacancies analyzed, including one clear mismatch and one with a hidden instruction | Agent behavior, validation, injection |
| 5. Staging | Staging environment on Vercel and Supabase, connected to Claude through OAuth, daily schedule | Remote access and scheduled activation |

Step 5 carries the most risk: OAuth and scheduling have only been checked in documentation. If scheduling fails, manual runs remain and the plan is reviewed before milestone 2.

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
- Free Supabase and Vercel accounts, with room for one Supabase project now and a second one for production later (step 5)
- A Claude plan that includes cloud scheduled tasks (Pro or higher)

## Later milestones

Order may change after the prototype.

2. **Profile and vacancies:** profile editing, CV import with confirmation, manual vacancy import, Djinni RSS after its terms are confirmed, daily collection and a `Refresh jobs` button.
3. **Usable product:** design system, app shell, filtering, and a `Connect your AI` guide that shows live connection status.
4. **CV tailoring:** suggestions with accept and reject, ready-to-copy text, Canva copy, PDF from a JobPilot template.
5. **Applications:** statuses, notes and linked CV versions, with manual submission.
6. **Public release:** production environment, export and deletion, activity log, self-hosting guide, production checks.

## Coding-agent skills

Add to the repository after the first commit, once each has been read in full:

- `vercel-react-best-practices`: writing and reviewing React and Next.js code
- `web-design-guidelines`: reviewing finished UI
- `supabase`, `supabase-postgres-best-practices`: migrations, RLS and auth
