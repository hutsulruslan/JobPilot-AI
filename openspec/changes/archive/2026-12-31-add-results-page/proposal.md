# Proposal

## Why

Claude analyzes vacancies and JobPilot stores the results, but nobody can see them: the site shows only four counts. The maintainer has to open the database to learn what a run decided. The prototype is complete when the agent's work reaches the user in a form they can check.

## What Changes

- **The home page lists the vacancies** with their recommendation, grouped as Apply, Consider, Skip and Not analyzed, and shows the state of the latest run.
- **A page for each vacancy** shows the recommendation, every supported requirement with the profile facts that prove it, the gaps, the open questions, and the full original text.
- **List and vacancy side by side**, as in the approved Vacancies screen. On a wide screen the list stays beside the open vacancy, and the home page already shows the first one. On a narrow screen they are separate views.
- **The first part of the approved design "Thread"**: colors for dark and light, type, the logo, and only the components that these pages use. The sign-in and approval pages get the same look.

The page follows the light or dark setting of the device. Nothing on it moves.

Not included, because the plan places them later: navigation, overview, filters, a button that hides the list, evidence lines, run history, a profile page, "Connect your AI", switches for theme and motion, and the landing page.

## Capabilities

### New Capabilities

- `analysis-results`: what a user sees of the analyses of their vacancies, and how it stays checkable.

### Modified Capabilities

None.

## Impact

- **Code:** home page, a new page `/vacancies/[id]`, a layout that both share, styles, and shared components in `src/components/`, which needs a row in the table of `AGENTS.md`.
- **Dependencies:** `lucide-react`, already part of the agreed stack, and `@axe-core/playwright` for accessibility tests.
- **Database:** no change. Reading uses the existing grants and RLS.
- **Docs:** `docs/design-system.md` from the approved draft, architecture and plan.
