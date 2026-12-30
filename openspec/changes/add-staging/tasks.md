# Tasks

Tasks marked **(maintainer)** need the maintainer's own accounts. Passwords and secrets are entered by the maintainer and never pass through chat or the repository.

## 1. Riskiest assumption first

- [x] 1.1 **(maintainer)** Create the Supabase project for staging; the project is reachable
- [x] 1.2 Split the seed into users and data; `supabase db reset` gives the same rows as before and all existing tests pass
- [x] 1.3 **(maintainer)** Apply the existing migrations to staging once; the role `analysis_writer` exists without RLS bypass and owns the three functions

## 2. Sign-in

- [x] 2.1 Remove registration and use JobPilot's own messages; browser tests cover the same answer for an unknown email and a wrong password, and local Auth refuses sign-ups
- [x] 2.2 Return after sign-in only to addresses inside JobPilot; tests cover foreign, protocol-relative and encoded addresses

## 3. Connection

- [x] 3.1 Turn on the local OAuth server without self-registration and add the discovery document and the pointer in the 401 answer; tests cover both, also for a changed host header
- [x] 3.2 Add the approval page with approve and deny; browser tests cover the page content, both answers, and missing, used and expired requests
- [x] 3.3 Add the list of connected applications with disconnect; a test proves that renewing access fails afterwards
- [x] 3.4 Test the whole flow locally with a registered test client: approve, call all three tools, and be refused with an unknown client and a changed return address
- [x] 3.5 Test that access from a connection cannot change the password or email; if it can, close it or stop and report

## 4. Protection

- [x] 4.1 Add the content security policy with a nonce and the other headers; browser tests prove that an injected script does not run, embedding is refused, and approval still returns to the application

## 5. Delivery

- [x] 5.1 Add the CI job that applies new migrations to a database with data; it fails on a deliberately broken migration
- [x] 5.2 Add the job that applies migrations to staging after CI, and turn off deployments of other branches; the workflow passes `actionlint`
- [x] 5.3 Add the check that runs after each deploy; it fails when pointed at a wrongly configured local app
- [x] 5.4 Update `docs/architecture.md`, `README.md` and the plan; they describe what was built, and the registration items move to the public release

## 6. Staging

- [ ] 6.1 **(maintainer)** Create the Vercel project, the GitHub environment with its secret, and the settings listed in the setup guide; the deploy check passes
- [ ] 6.2 **(maintainer)** Create the two staging users and load the fictional data; both can sign in and see only their own data
- [ ] 6.3 **(maintainer)** Register Claude as a client and add the connector; a manual run stores analyses
- [ ] 6.4 Exceed the request limit on purpose; the answer is 429
- [ ] 6.5 **(maintainer)** Create the daily task with only the JobPilot connector; a run completes while the computer is off
