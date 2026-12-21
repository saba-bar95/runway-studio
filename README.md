# Runway Studio

Interactive financial scenario & cash-flow modeling workspace built with **Next.js (App Router)**, **TypeScript**, **TanStack Query v5**, **TanStack Table + Virtual**, **Zustand**, **Recharts**, and **Server-Sent Events (SSE)**.

Model runway, burn rate, hiring plans, bridge rounds, FX currencies (`USD` / `EUR` / `GEL`), and unit-economics scenarios with instant optimistic updates, cell-level ledger overrides, Undo/Redo history, and live read-only board sharing.

## Highlights

- **SSR + TanStack Query Hydration:** Server Components prefetch initial scenarios and notes into `HydrationBoundary` + `dehydrate`, eliminating loading flicker while preserving client-side optimistic mutations and automatic rollback on failure.
- **Real-Time SSE Cache Sync:** `/api/stream` broadcasts scenario updates, notes, and live viewer presence across tabs and `/share/[id]` read-only boards, updating TanStack Query caches in place without polling.
- **Virtualized Spreadsheet Ledger (`@tanstack/react-table` + `@tanstack/react-virtual`):** Smoothly renders 12–60 monthly projection rows with inline editable cells (Revenue, Payroll, Fixed OpEx overrides), status filtering, override indicators, and CSV export.
- **Undo / Redo History (Zustand + TanStack Query):** Per-scenario history stack wired to `Ctrl+Z` / `Ctrl+Shift+Z` with slider drag coalescing so financial modeling feels responsive and reversible.
- **Deterministic Financial Engine (`src/lib/finance.ts`):** Pure TypeScript P&L, cash-flow, fractional runway interpolation, operating break-even, burn multiple, and 5×5 Growth × Churn sensitivity matrix—covered by Vitest unit tests and Playwright E2E tests.

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Data & State:** TanStack Query v5, Zustand v5, Zod
- **Grid & Visualization:** TanStack Table v8, TanStack Virtual v3, Recharts, Tailwind CSS v4
- **Real-Time & Persistence:** Neon Postgres + Drizzle ORM (`@neondatabase/serverless`) in production with automatic zero-config JSON fallback locally (`.data/runway-studio.json`), plus Server-Sent Events (`/api/stream`)
- **Testing & CI:** Vitest, Playwright, GitHub Actions

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev         # Start local dev server
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Vitest unit tests (financial invariants + store CRUD)
npm run build       # Production Next.js build
npm run test:e2e    # Playwright end-to-end suite (builds/serves on port 3095)
```

## Project Structure

```text
src/
  app/
    page.tsx                          # SSR entry hydrating TanStack Query
    share/[id]/page.tsx               # Live read-only shareable board + dynamic metadata
    api/
      scenarios/route.ts              # GET/POST scenarios (Zod-validated)
      scenarios/[id]/route.ts         # GET/PATCH/DELETE scenario
      scenarios/[id]/duplicate/       # POST clone scenario
      scenarios/[id]/comments/        # GET/POST scenario notes
      stream/route.ts                 # SSE real-time pub/sub endpoint
      presence/route.ts               # Live viewer heartbeat
  components/                         # Toolbar, KPI strip, sidebar, charts, virtualized grid, matrix, drawer
  hooks/                              # TanStack Query hooks + SSE cache synchronization
  lib/                                # Pure financial engine + QueryClient helper
  server/                             # Persistent store, seed scenarios, SSE hub
  store/                              # Zustand UI state + Undo/Redo snapshot stack
  types/                              # Shared Zod schemas & TypeScript models
e2e/
  runway-studio.spec.ts               # Playwright E2E user flow
```
