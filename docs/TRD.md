# Technical Requirements Document (TRD)

## ExampleHR Time Off — Frontend Prototype

**Version:** 1.1  
**Status:** Implementation complete (take-home assignment)  
**Stack:** React 19, TypeScript, Vite, TanStack Query v5, MSW, Tailwind CSS, React Router  
**Storybook:** Deployed via Vercel (`vercel.json`); see README for setup

---

## 1. Purpose and scope

This document describes the technical design for a multi-location time-off experience used by employees (view balances, submit requests) and managers (review pending requests, approve or deny). The backend is simulated in-process via an **HCM simulator** and exposed through **MSW** HTTP handlers so the UI can be developed and tested without a real HR system.

**In scope**

- Batch and per-cell balance reads with intentional staleness
- Optimistic mutations for submit and approve/deny flows
- Periodic reconciliation (batch refetch, cell comparison, anniversary detection)
- Mock failure modes (silent write failure, stale reads, conflicts, insufficient balance)

**Out of scope**

- Authentication, authorization, and multi-tenant isolation
- Production app hosting, observability, and real HCM integration contracts

---

## 2. Framework choice: Vite instead of Next.js App Router

The assignment brief suggests Next.js (App Router) and Storybook. This prototype uses **Vite + React Router** instead. That is an intentional deviation, justified below.

| Factor | Next.js App Router | Vite + React Router (chosen) |
|--------|-------------------|------------------------------|
| **Assignment focus** | Full-stack routing, RSC, SSR | Client-side server-state UX (stale reads, optimistic mutations, cache races) |
| **Storybook alignment** | Requires extra wiring (`nextjs` framework preset, mock router) | First-class `@storybook/react-vite` — same bundler as the app |
| **MSW in dev/tests** | Works, but App Router server components blur the client/server boundary for a UI-only mock | Single client bundle; MSW worker intercepts `fetch` uniformly in dev, Jest, and Storybook |
| **TanStack Query** | Typically mounted in a client layout; queries still client-only | Identical pattern without RSC split |
| **CI speed** | Heavier cold start (Next build + Storybook) | `vite build` + `storybook build` are fast; interaction tests run against static output |
| **Scope** | SSR/ISR/RSC add surface area unrelated to HCM cache semantics | Smaller tree; features map 1:1 to assignment screens |

**What we give up:** file-based routing conventions, SSR, and production Next deployment patterns. None of those are required to demonstrate optimistic updates, cache invalidation, or background-refetch reconciliation.

**What we keep:** React 19, TypeScript, Storybook 8 with `play` functions and test-runner, and the same component/hook architecture we would use inside a Next.js `"use client"` tree. A later migration would move `src/features/*` into `app/(employee)/employee/[id]/page.tsx` and `app/manager/page.tsx` with minimal hook changes.

**Storybook deployment:** static build output (`storybook-static/`) is deployed to Vercel via `vercel.json` and `.github/workflows/deploy-storybook.yml` (see README).

---

## 3. Problem statement and challenges

| Challenge | Description | Design response |
|-----------|-------------|-----------------|
| **Multi-location balances** | One employee has independent balances per work location. | Batch endpoint for overview; cell endpoint for authoritative per-location reads. |
| **Stale aggregate reads** | Batch APIs may lag behind cell APIs (~5% stale reads in the simulator). | Compare batch vs cell `version` and `availableDays`; show stale badges and refresh affordances. |
| **Optimistic UX vs HCM truth** | Users expect instant feedback; HCM writes are slow and sometimes fail silently. | TanStack Query `onMutate` / `onError` / `onSettled`; invalidate after settle. |
| **Race on approval** | Manager approval must deduct balance atomically on the server. | Approve mutation **prefetches cell balance** before PATCH; optimistic deduction in cache. |
| **Anniversary bonuses** | Balance can increase without a user action. | `detectBalanceIncreases` on batch refetch; toast when `availableDays` rises. |
| **Silent failures** | ~10% of writes return success but do not persist (simulator). | Documented limitation; `invalidateQueries` on settle reduces drift; production would need idempotency and outbox patterns. |

---

## 4. Architecture overview

```mermaid
flowchart TB
  subgraph ui [React UI]
    EV[EmployeeView]
    MV[ManagerView]
    Shared[Shared components]
  end

  subgraph data [Data layer]
    Hooks[TanStack Query hooks]
    Keys[queryKeys]
    Client[apiFetch client]
  end

  subgraph mock [Local mock stack]
    MSW[MSW server / worker]
    HCM[HCM simulator]
    Store[In-memory store]
  end

  EV --> Hooks
  MV --> Hooks
  Hooks --> Keys
  Hooks --> Client
  Client --> MSW
  MSW --> HCM
  HCM --> Store
```

**Layers**

1. **Features** (`src/features/*`) — route-level screens; minimal business logic.
2. **API hooks** (`src/api/hooks/*`) — queries and mutations; cache updates.
3. **API clients** (`src/api/balances.ts`, `requests.ts`) — typed `fetch` wrappers.
4. **HCM simulator** (`mocks/hcm-simulator/*`) — domain rules, seeded data, probabilistic behaviors.
5. **MSW** (`mocks/handlers`, `mocks/server.ts`, `mocks/browser.ts`) — maps REST routes to simulator functions.

---

## 5. TanStack Query rationale

TanStack Query was chosen because this application is **server-state heavy**: balances and requests are remote, shared, and subject to refetch and mutation lifecycle.

**Why not only React state or Redux?**

- Built-in **caching**, **deduplication**, and **background refetch** (e.g. 60s balance interval).
- First-class **mutation lifecycle** for optimistic updates and rollback.
- **Query key** factory enables precise invalidation (`balances.batch`, `balances.cell`, `requests.list`).

**Query key design** (`src/api/queryKeys.ts`)

- Hierarchical keys: `['balances', 'batch', employeeId]`, `['balances', 'cell', employeeId, locationId]`.
- Request lists include filter objects so pending vs employee-scoped lists do not collide.

**Default client options** (`App.tsx`)

- `staleTime: 30_000` reduces redundant refetches on navigation.
- `retry: 1` for queries in the app shell; tests disable retry.

---

## 6. Optimistic vs pessimistic updates

| Operation | Strategy | Rollback trigger |
|-----------|----------|------------------|
| **Submit time off** | Optimistic: deduct batch balance; prepend optimistic request | `onError` restores previous batch and request list |
| **Approve request** | Optimistic: deduct batch + cell; remove from pending; mark approved | `onError` restores all touched caches |
| **Deny request** | Optimistic: update list statuses only | `onError` restores pending and employee lists |
| **Approve prefetch** | **Pessimistic read** of cell balance before PATCH | Ensures mutation starts from latest cell snapshot in cache |

Submit and deny are fully optimistic on the client because the user action is unambiguous. Approve combines a **authoritative cell read** (pessimistic for that read) with optimistic list/balance updates because the PATCH still has latency.

---

## 7. Cache invalidation strategy

After every mutation `onSettled`:

- **Submit:** invalidate employee batch, employee requests, and global pending list.
- **Approve / deny:** invalidate batch, cell (approve only), pending list, and employee requests.

Invalidation reconciles optimistic state with the simulator after success, silent failure, or partial errors. Refetch-on-window-focus and `refetchInterval` on batch further reduce long-lived drift.

---

## 8. Background refetch vs in-flight mutations

Batch balances refetch automatically every 60 seconds (`useBalancesBatch`) and on window focus. A user can submit or approve a request while one of those refetches is already in flight, or while a prior mutation is still settling. Without a explicit policy, stale server data can overwrite optimistic cache writes and the UI will briefly (or permanently) lie.

### Policy

| Mechanism | Where | Purpose |
|-----------|-------|---------|
| **`cancelQueries` in `onMutate`** | All mutation hooks (`useSubmitTimeOffRequest`, `useApproveRequest`, `useDenyRequest`) | Cancels in-flight reads for keys the mutation is about to touch so a slow background refetch cannot land after the user acts but before the optimistic write. |
| **Optimistic cache write** | Same `onMutate` handlers | Applies the expected post-action state immediately (balance deduction, list removal, status change). |
| **`onError` rollback** | Same hooks | Restores snapshots captured in `onMutate` if the HCM rejects the write. |
| **`invalidateQueries` in `onSettled`** | Same hooks | Always refetches authoritative state after the mutation finishes—success, explicit error, or silent HCM failure—so optimistic drift is bounded. |
| **Optimistic overlay in UI** | `EmployeeView` → `BalanceList` → `BalanceCard` | While `submitMutation.isPending`, passes `optimisticLocationId` so the affected location shows a visual pending state independent of refetch timing. |

### Sequence: submit while batch refetch is in flight

```mermaid
sequenceDiagram
  participant UI as EmployeeView
  participant RQ as TanStack Query
  participant MSW as MSW / HCM

  MSW-->>RQ: batch GET (slow, in flight)
  UI->>RQ: submit mutation starts
  RQ->>RQ: cancelQueries(batch, requests)
  RQ->>RQ: optimistic deduct + prepend request
  UI->>UI: optimisticLocationId overlay
  Note over MSW,RQ: cancelled batch GET discarded
  MSW-->>RQ: POST /requests completes
  RQ->>RQ: invalidateQueries on settle
  MSW-->>RQ: batch GET (fresh truth)
```

### Component tree mapping

| UI layer | Concern | Data hook / signal |
|----------|---------|-------------------|
| `EmployeeView` | Detect anniversary increases on batch change; drive submit overlay | `useBalancesBatch`, `useSubmitTimeOffRequest`, `detectBalanceIncreases` + `toast` |
| `BalanceList` | Stale banner, retry, forward optimistic flag | Props from parent queries |
| `BalanceCard` | Per-location stale badge and optimistic overlay | `isStale`, `isOptimistic` |
| `ManagerView` | Approve/deny with list optimism | `useApproveRequest`, `useDenyRequest`, `usePendingRequests` |
| Mutation hooks | Cancel → optimistic → rollback → invalidate | `onMutate` / `onError` / `onSettled` |

### Why not block all refetches until mutations settle?

Disabling `refetchInterval` globally would reduce races but also hide anniversary bonuses and stale-batch healing until the user manually refreshes. Cancelling only the **keys being mutated** keeps unrelated queries (e.g. cell reads for other locations, manager pending list during employee submit) fresh while protecting the rows the user is actively changing.

### Residual risk

A refetch **started after** `onMutate` completes but **before** `onSettled` invalidation could still overwrite optimistic data for that key. In practice mutation latency is short and `onSettled` invalidation follows immediately; production hardening would use TanStack Query `meta` flags or mutation-scoped `isMutating` guards in `select`/structural sharing. Silent HCM failures rely on post-settle invalidation to heal optimistic deductions (see §12).

---

## 9. Reconciliation

**Batch vs cell (staleness UI)**

- `EmployeeView` loads batch via `useBalancesBatch` and parallel cell queries via `useQueries`.
- Locations where `cell.version !== batch.version` or days differ are flagged in `BalanceList`.

**Anniversary detection**

- `detectBalanceIncreases(previous, current)` in `src/lib/reconcile.ts` compares successive batch snapshots.
- When `availableDays` increases for the same `employeeId:locationId`, a toast announces the bonus.
- Simulator endpoint `POST /api/simulate/anniversary` applies bonuses for demos and Storybook.

---

## 10. Mock HCM simulator

**Seed data:** three employees, four locations, nine balance cells, four requests (three pending).

**Behaviors** (`mocks/hcm-simulator/behaviors.ts`)

- Random network delay (100–2000 ms); disabled in unit tests via Jest mock.
- `shouldSilentFail()` — 10% of successful-looking writes do not persist.
- `shouldReturnStaleRead()` — 5% of cell reads return intentionally stale data.
- Standard errors: 404 not found, 409 insufficient balance / conflict, 422 validation.

**Store** (`mocks/hcm-simulator/store.ts`)

- Single in-memory store; `resetStore()` re-seeds for test isolation.

---

## 11. API surface (mock)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/balances/batch?employeeId=` | All balances for employee |
| GET | `/api/balances/:employeeId/:locationId` | Single cell balance |
| GET | `/api/requests?status=&employeeId=` | Filtered requests |
| POST | `/api/requests` | Submit request |
| PATCH | `/api/requests/:id` | Approve or deny |
| POST | `/api/simulate/anniversary` | Trigger anniversary bonus (demo) |

Errors return JSON `{ code, message }` with appropriate HTTP status.

---

## 12. Alternatives considered

| Alternative | Pros | Cons | Decision |
|-------------|------|------|----------|
| **Next.js App Router** | Brief default; SSR/RSC | Extra complexity for a client-state take-home; Storybook needs Next adapter | Rejected; see §2 |
| **Redux Toolkit + RTK Query** | Single store, familiar patterns | More boilerplate for a small app | Rejected; TanStack Query sufficient |
| **Pessimistic-only mutations** | Simpler mental model | Poor perceived performance on slow HCM | Rejected for submit/approve lists |
| **WebSockets for balances** | Real-time | Overkill for assignment; simulator is HTTP | Deferred |
| **Single balance endpoint** | Simpler API | Cannot model stale batch vs fresh cell | Rejected |
| **json-server / Mirage** | Quick CRUD | Harder to encode silent failure and versioning | Rejected in favor of custom simulator |

---

## 13. Test strategy

| Layer | Location | Tools | Guards against |
|-------|----------|-------|----------------|
| **Unit** | `__tests__/unit/*` | Jest | Simulator rules, reconciliation math, query key shape |
| **Integration** | `__tests__/integration/*` | MSW `setupServer`, `renderHook` + `QueryClientProvider` | Optimistic mutations, rollback, silent failure healing, refetch-vs-mutation races |
| **Components** | `__tests__/components/*` | Testing Library + MSW | Screen wiring, anniversary toast, smoke regressions |
| **Stories (CI)** | `stories/*.stories.tsx` | Storybook + `@storybook/test-runner` | Interaction flows: stale refresh, optimistic overlay, HCM rejection, manager approve/deny |

**MSW lifecycle (integration/components)**

- `beforeAll`: `server.listen()`
- `afterEach`: `server.resetHandlers()` + `resetStore()`
- `afterAll`: `server.close()`

**Storybook test-runner (CI)**

- Build static Storybook (`npm run build-storybook`)
- Serve on port 6006 and run `npm run test-storybook` (executes every story `play` function in headless Chromium)
- Catches UI regressions that Jest hook tests cannot see (overlays, banners, dialog flows)

**Story MSW statefulness**

Manager approval stories use mutable in-memory pending lists so `PATCH` approve removes a request before `onSettled` invalidation refetches—mirroring real HCM behavior. Static handlers that always return the same pending row would cause post-settle refetch to resurrect approved requests and fail interaction tests.

**Coverage goals**

- Simulator: reset, anniversary conflict, insufficient balance, silent failure
- Reconciliation: increase detection edge cases
- Mutations: optimistic success, 409 rollback, deny, silent-failure invalidation, refetch-during-submit race
- Views: smoke render, anniversary toast on batch increase
- Stories: all `play` functions pass in CI

---

## 14. Trade-offs and known limitations

1. **Silent HCM failures** — UI may briefly show success; invalidation usually heals state but not guaranteed under extreme timing.
2. **Optimistic IDs** — Submit uses temporary `optimistic-*` ids until refetch replaces them.
3. **No ETag / If-Match** — Version fields are displayed and compared but not sent on writes; real systems would use concurrency tokens.
4. **Simulator single-process** — Not representative of distributed HCM latency or partial outages.
5. **Toast on every increase** — Anniversary detection cannot distinguish bonus vs manual correction without server event metadata.

---

## 15. Future work

- Idempotency keys on submit/approve
- Server-sent events or polling for balance changes
- Structured logging when `silentFailure` is detected in API responses (if exposed)
- E2E tests (Playwright) against MSW worker in CI

---

## 16. References

- [TanStack Query mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [MSW Node integration](https://mswjs.io/docs/integrations/node)
- Project `README.md` for setup and scripts
