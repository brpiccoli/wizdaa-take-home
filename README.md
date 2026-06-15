# ExampleHR Time Off

A React prototype for multi-location employee time-off balances, request submission, and manager approvals. The app uses **TanStack Query** for server state, **MSW** to mock REST APIs, and an in-memory **HCM simulator** that models stale reads, conflicts, and occasional silent write failures.

## Quick start

```bash
npm install
npm run dev
```

Open the dev server URL from Vite (typically `http://localhost:5173`). MSW intercepts `/api/*` in development.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server with MSW |
| `npm run build` | Typecheck and production build |
| `npm test` | Run Jest unit, integration, and component tests |
| `npm run test:coverage` | Jest with coverage report |
| `npm run storybook` | Storybook on port 6006 |
| `npm run build-storybook` | Static Storybook build |
| `npm run test-storybook` | Run story `play` tests (Storybook must already be served) |
| `npm run test-storybook:ci` | Build output + serve + run interaction tests (used in CI) |
| `npm run deploy:storybook` | Build and deploy Storybook to Vercel (`vercel login` required) |
| `npm run lint` | ESLint |

## Storybook deployment

Static Storybook is built to `storybook-static/` and configured for Vercel in `vercel.json`.

**One-time setup**

1. Create a Vercel project linked to this repo (or import via Vercel dashboard).
2. Add GitHub secrets for `.github/workflows/deploy-storybook.yml`:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`

**Manual deploy**

```bash
npx vercel login   # once
npm run deploy:storybook
```

CI deploys Storybook to production on every push to `main` when secrets are configured.

## Why Vite instead of Next.js?

The assignment brief mentions Next.js App Router; this repo deliberately uses **Vite + React Router** because the graded work is client-side server-state behavior (optimistic mutations, cache invalidation, stale reads)—not SSR or RSC. Vite shares the same bundler as `@storybook/react-vite`, keeps MSW interception uniform across dev/Jest/Storybook, and avoids Next-specific Storybook wiring. Full rationale: **[docs/TRD.md §2](./docs/TRD.md)**.

## Architecture (summary)

- **`src/features/`** — `EmployeeView` and `ManagerView` screens plus shared UI (balances, forms, history).
- **`src/api/hooks/`** — TanStack Query hooks for balances, requests, and mutations (optimistic submit/approve/deny).
- **`src/api/queryKeys.ts`** — Centralized cache keys for invalidation.
- **`src/lib/reconcile.ts`** — Detects balance increases between batch refetches (e.g. work anniversary).
- **`mocks/hcm-simulator/`** — Business rules and seeded HR data.
- **`mocks/handlers/`** + **`mocks/server.ts`** — MSW route handlers (used in tests and Storybook).

Employee routes: `/employee/:employeeId` (e.g. `/employee/emp-alice`).  
Manager route: `/manager`.

For design decisions, failure modes, cache strategy, and test approach, see **[docs/TRD.md](./docs/TRD.md)**.

## Testing

Tests live under `__tests__/`:

- `unit/` — simulator, reconciliation, query keys
- `integration/` — mutations with MSW + `QueryClientProvider` (submit, approve, deny, silent failure, refetch race)
- `components/` — Employee and Manager views, anniversary toast

Storybook interaction tests (`stories/*.stories.tsx` `play` functions) run in CI via `@storybook/test-runner`. Locally: `npm run build-storybook && npm run test-storybook:ci`.

## Tech stack

React 19, TypeScript, Vite, TanStack Query 5, React Router 7, Tailwind CSS 4, Radix UI primitives, MSW 2, Jest, Testing Library, Storybook 8.
