# JobPilot AI

An open-source career workspace. JobPilot stores your profile, vacancies and applications; your own Claude connects to it over MCP and does the analysis. JobPilot makes no AI calls and never asks for AI account credentials.

**Status:** early prototype. See the [implementation plan](docs/implementation-plan.md).

## Run locally

You need Node.js 24, the version that CI and staging use, and Docker.

```sh
npm install
npm run db:start    # the first start downloads several GB of images
npm run env:local   # writes .env.local
npm run dev         # http://localhost:3000
```

Sign in as `john@example.test` or `jane@example.test` with the password `jobpilot-local`. Both are fictional, and this password exists only in the local database. There is no registration.

| Command | Does |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Tests data isolation, analysis runs, the MCP tools, sign-in and what a connected application may do. Needs local Supabase and `.env.local`, but no running app |
| `npm run test:browser` | Builds the app and tests sign-in, connecting an application and the page protection in Chromium, on port 3100. Needs local Supabase and `.env.local`. Run `npx playwright install --only-shell chromium` once before |
| `npx supabase db advisors --fail-on warn` | Checks the local database for security and performance problems |
| `npx openspec validate --all --strict` | Checks the format of specs and changes |
| `bash scripts/migrate-existing-data.sh staging` | Recreates the local database as on the branch `staging`, then applies your new migrations to its data |
| `npm run db:reset` | Recreates the local database from migrations and seed data |
| `npm run db:types` | Regenerates database types after a migration |

Database browser: http://127.0.0.1:54323.

## Connect Claude Code locally

You need [Claude Code](https://code.claude.com/docs/en/setup) installed and signed in. The repository has an `.mcp.json` that connects it to the app on your machine as John Doe.

1. Start the database and the app as described above. The app must run on port 3000.
2. Run `claude` in the repository folder. Trust the folder and approve the `jobpilot` server when asked.
3. Check with `/mcp` that `jobpilot` is connected and offers three tools.
4. Ask Claude to analyze your pending vacancies in JobPilot.

Claude Code gets a fresh token from `scripts/mcp-local-headers.mjs` on every connection. If the server fails to connect, run `node scripts/mcp-local-headers.mjs`: it prints the reason. When it works, it prints a token, so do not share the output.

An analysis changes the local data. `npm run db:reset` restores it.

## Documentation

- [Product context](docs/product-context.md)
- [Architecture](docs/architecture.md)
- [Implementation plan](docs/implementation-plan.md)
- [Staging setup](docs/staging-setup.md)

## License

[MIT](LICENSE)
