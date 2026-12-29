# JobPilot AI

An open-source career workspace. JobPilot stores your profile, vacancies and applications; your own Claude connects to it over MCP and does the analysis. JobPilot makes no AI calls and never asks for AI account credentials.

**Status:** early prototype. See the [implementation plan](docs/implementation-plan.md).

## Run locally

You need Node.js 22.20 or newer and Docker.

```sh
npm install
npm run db:start    # the first start downloads several GB of images
npm run env:local   # writes .env.local
npm run dev         # http://localhost:3000
```

Sign in as `olena@example.test` or `marko@example.test` with the password `jobpilot-local`. Both are fictional and exist only in the local database.

| Command | Does |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Proves that users cannot reach each other's data. Needs local Supabase |
| `npm run db:reset` | Recreates the local database from migrations and seed data |
| `npm run db:types` | Regenerates database types after a migration |

Database browser: http://127.0.0.1:54323.

## Documentation

- [Product context](docs/product-context.md)
- [Architecture](docs/architecture.md)
- [Implementation plan](docs/implementation-plan.md)
