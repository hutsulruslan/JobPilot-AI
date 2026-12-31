# Proposal

## Why

The prototype has to prove that a user's own Claude can work with JobPilot on a schedule while the user's computer is off. That needs a public address and a sign-in that Claude can use. Until now both were only checked in documentation. A public address also means that strangers will find the app, so protection is part of this change, not a later step.

## What Changes

- **Staging environment** on Vercel and Supabase with fictional data only. Merging into `staging` deploys the app and applies new migrations.
- **Claude signs in through OAuth.** The user approves the connection on a JobPilot page and can disconnect it again. The local script stays for local work.
- **Only known clients.** Claude is registered by the maintainer in advance. Unknown applications cannot register themselves.
- **Registration is closed.** The sign-in form no longer creates accounts. The maintainer creates the two staging accounts.
- **Protection for a public site:** security headers, a request limit, and sign-in messages that reveal nothing.
- **CI** applies new migrations to a database that already holds data, and checks staging after each deploy.
- **A daily schedule** in the maintainer's Claude account.

Not included: open registration with email confirmation (before the public release), production, a results page (step 4) and a connection guide for other users (milestone 3).

## Capabilities

### New Capabilities

- `account-access`: how people sign in and who can get an account.
- `claude-connection`: how a user connects their Claude, what they approve, and how they disconnect it.
- `web-protection`: how the public site protects its pages and limits abuse.

### Modified Capabilities

- `mcp-access`: clients can find out how to sign in.

## Impact

- **Code:** consent page, list of connections, sign-in form without registration, discovery document, headers in the proxy.
- **Database:** no schema change is planned. The seed data is split so that staging gets the data without the publicly known local password.
- **Services:** one Vercel project, one Supabase project, one GitHub environment with one secret, one connector and one scheduled task in Claude.
- **Docs:** architecture, README, and the plan: the two registration items move to the public release.
