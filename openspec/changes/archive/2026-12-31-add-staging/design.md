# Design

## Context

See `proposal.md` for the motivation. Checked in the documentation on 2026-12-30; what is not yet tried in practice is listed under risks.

- Supabase has an OAuth 2.1 server on all plans, in beta. JobPilot provides the approval page.
- **Its tokens have the same rights as a normal session.** There are no custom scopes. The only difference is a `client_id` in the token.
- Claude needs a 401 that points to a discovery document, and returns to one fixed address: `https://claude.ai/api/mcp/auth_callback`.
- Claude lets the user enter the client ID of a client registered in advance.
- The built-in email service of Supabase sends two messages an hour, and only to members of the project's team.
- Vercel Hobby allows one rate limiting rule per project, counted by IP address.

## Goals / Non-Goals

**Goals:**

- The riskiest assumptions are tried first: the database role on hosted Supabase, then the connection from Claude.
- No secret with full access to an account is stored anywhere.

**Non-Goals:**

- Connecting clients other than Claude. Claude Code keeps using the local script with the local database.
- Production settings. They reuse this work later.

## Decisions

### 1. Claude is registered in advance

The maintainer registers one public client with Claude's return address and enters its ID when adding the connector. Self-registration stays off.

*Alternative:* dynamic client registration needs no ID to copy, but lets anyone register an application under any name, for example "Claude", and ask users to approve it. Since every approval gives full access, that risk is not worth the convenience. The question returns when other users connect.

### 2. Registration is closed instead of protected

Staging has two users, both of them the maintainer's. Open registration would need confirmed email, a mail service and bot protection, and would protect an empty feature. The sign-up code is removed rather than hidden, and the hosted setting refuses sign-ups too. Both open items about registration move to the public release.

### 3. Staging data without the known password

The local password is public in the repository, so the local users must never exist on staging. The seed splits into `users.sql`, used only locally, and `data.sql`, which finds the users by email. On staging the maintainer creates the two users with own passwords and runs `data.sql` once.

### 4. GitHub Actions applies migrations, with one narrow secret

After the required CI jobs pass on `staging`, a job applies new migrations with `supabase db push`. Its only secret is the connection string of the staging database, stored in a GitHub environment that only the `staging` branch can use. Vercel deploys the code on its own, so every migration must also work with the previous version of the code.

*Alternatives:* a Supabase access token would reach every project of the account, including production later. Supabase's GitHub integration needs no secret, but runs separately from our CI and hides the steps this project wants to teach.

### 5. Migrations are tested on a database with data

A CI job builds the database from the migrations of the target branch, loads the seed data, applies the new migrations and runs the tests. A fresh database, as used until now, cannot show a migration that fails on existing rows.

### 6. Hosted settings are a checklist that a script verifies

Settings in the Supabase and Vercel dashboards are made by hand once. After each deploy a check reads what is publicly visible: sign-up is off, self-registration is off, the endpoint answers 401 with the right pointer, the discovery document is correct, and the headers are present. A changed setting is then noticed without giving CI access to the dashboards.

### 7. Content security policy with a nonce

The proxy creates a policy with a new nonce for each page. `form-action` must allow `https://claude.ai`, because browsers apply it to the redirect after approval. This makes every page dynamic, which costs little here.

*Alternative:* a fixed policy with `unsafe-inline` for scripts is simpler and does not stop injected scripts.

### 8. One limit rule for sign-in and MCP

The single rule covers `/login` and `/api/mcp` together. Claude's servers share addresses, so the limit must stay well above a normal run of about ten requests. The limit of 20 runs a day in the database stays the real protection against loops, also for scheduled runs: the documentation shows no limit on the length of a run in Claude itself.

### 9. The scheduled task gets JobPilot and nothing else

The task uses no repository, and all other connectors are removed from it. A vacancy with a hidden instruction then has no mail, files or code to reach.

### 10. Only `staging` deploys

Vercel would otherwise build every branch and pull request at a public address with access to the staging database. Those builds are turned off.

## Risks / Trade-offs

- [Hosted Supabase refuses the `analysis_writer` role] → First task. If it fails, stop and revisit that design before anything else.
- [An application's access equals a full session: with a leaked token someone could read all of the user's data through the API for up to an hour] → Only Claude is registered, the user approves and can disconnect. Password and email changes with such a token are tested, because the documentation does not answer this.
- [Tokens are issued for the whole Supabase project, not only for the MCP endpoint] → Each environment has its own project, and nothing else uses it.
- [The OAuth server and Claude's scheduled tasks are both previews] → Manual runs remain if scheduling fails, as the plan says.
- [A free Supabase project pauses after a week without activity] → The daily run keeps it active. If it pauses, the maintainer resumes it.

## Migration Plan

1. Create the Supabase project and apply the existing migrations. Check the role.
2. Build and test everything locally, including the whole OAuth flow.
3. Deploy, make the dashboard settings, run the check.
4. Connect Claude, run by hand, then turn on the schedule.

To undo it, disconnect the application and pause the Supabase project. Local development does not depend on staging.
