# Runway Studio

Interactive financial scenario and cash-flow modeling workspace built with **Next.js 15 (App Router)**, **TypeScript**, **TanStack Query v5**, **TanStack Table + Virtual**, **Zustand**, **Recharts**, and **Drizzle ORM**.

Model cash runway, burn rate, hiring plans, funding tranches, FX currencies (`USD` / `EUR` / `GEL`), and unit-economics scenarios with instant optimistic updates, cell-level ledger overrides, Undo/Redo history, deterministic insights, and live read-only board sharing.

- **Live App:** https://runway-studio-pi.vercel.app
- **Shared Read-Only Board Example:** https://runway-studio-pi.vercel.app/share/base-case
- **Health Endpoint:** https://runway-studio-pi.vercel.app/api/health

---

## Core Features

- **Multi-Scenario Modeling & Board Comparison:** Includes Seed, Aggressive Expansion, and Conservative/Downside presets, plus custom scenario creation, cloning, inline renaming, 2-step delete confirmation, live baseline comparison deltas (`Compare`), and a **Compare All** side-by-side board summary table.
- **Dual Slider + Direct Numeric Inputs (`USD` / `EUR` / `GEL`):** Drag sliders or type exact figures directly with zero leading-zero traps (`src/lib/numberInput.ts`), automatic currency conversion, and planned monthly events (`hire`, `funding`, `expense`, `capex`).
- **Virtualized Financial Ledger (`@tanstack/react-table` + `@tanstack/react-virtual`):** Smoothly renders 12–60 monthly projection rows with SSR initial measurement (`initialRect`), inline editable overrides (`Revenue`, `Payroll`, `Fixed OpEx`), status filters (`All`, `Burning`, `Profitable`, `Overrides`, `Events`), one-click override reset, and CSV export.
- **Interactive Charts & Milestones (`Recharts`):** Cash Balance & Runway Trajectory (with vertical milestone markers for Operating Break-Even, funding tranches, and planned events plus comparison overlay) and Revenue vs. Total Costs & Net Cash Flow.
- **5×5 Growth × Churn Sensitivity Matrix:** Dynamically centered with unique, strictly increasing steps even near 0% churn or growth; click any cell to apply that growth/churn pair.
- **Model Insights, 1-Click Simulations & Stress-Tests (`src/lib/insights.ts`):** Deterministic diagnostics for cash-out / 6-month fundraising buffer, cash trough, net MRR contraction, churn reduction savings, hiring deferral impact (+3 months), and burn-multiple efficiency—paired with 1-click undoable simulation and stress-test buttons (`Churn +2%`, `Growth −3%`, `OpEx −15%`).
- **Built-In Guide & Formula Tooltips:** **How it works** modal (`HowItWorksModal`) and `ⓘ` formula popovers on every KPI card.
- **Undo / Redo & Live Collaboration:** Per-scenario Zustand history stack (`Ctrl+Z` / `Ctrl+Shift+Z`) synced with debounced optimistic TanStack Query mutations, scenario notes drawer (`CommentsDrawer`), and live `/share/[id]` read-only boards updated over Server-Sent Events (`/api/stream`).

---

## Architecture & Engineering Highlights

```text
SSR Server Components (page.tsx, share/[id]/page.tsx)
  └─► TanStack Query HydrationBoundary (dehydrated initial scenarios & notes)
        └─► Client Workspace (Debounced Optimistic Cache + Monotonic Sequence Guard)
              ├─► Zustand Store (per-scenario Undo/Redo snapshot stack, UI state)
              ├─► Zod-Validated Next.js API Routes (/api/scenarios/*, /api/health)
              │     └─► Dual Storage: Neon Postgres + Drizzle ORM (prod) / Local JSON (dev)
              └─► SSE Pub/Sub Hub (/api/stream + /api/presence)
```

- **Race-free slider editing:** Assumption sliders update the TanStack Query cache immediately at 60fps while debouncing `PATCH` requests (220ms) with flush-on-switch and a monotonic per-scenario sequence guard (`src/hooks/useScenarios.ts`) so stale network responses never overwrite newer edits.
- **RSC-safe Query Keys:** Query keys live in `src/lib/queryKeys.ts` separate from `"use client"` hooks so Server Components can dehydrate TanStack Query state cleanly.
- **Build-time safe Neon Postgres:** Lazy `getDb()` initialization, idempotent `CREATE TABLE IF NOT EXISTS` schema bootstrap, and automatic seeding on first boot (`src/db/index.ts`, `src/server/store.ts`), with seamless fallback to `.data/runway-studio.json` when `DATABASE_URL` is unset.

---

## Financial Model & Formulas

All internal calculations run in canonical **USD** in `src/lib/finance.ts` and convert at presentation time (`USD = 1`, `EUR = 0.92`, `GEL = 2.75`).

| Metric | Formula / Behavior |
| --- | --- |
| **Monthly MRR** | `MRR[t] = max(0, MRR[t-1] + MRR[t-1] × (Growth% / 100) − MRR[t-1] × (Churn% / 100))`; manual revenue overrides cascade into subsequent months |
| **Gross Profit & COGS** | `COGS = Revenue × (1 − GrossMargin% / 100)`, `GrossProfit = Revenue − COGS` |
| **Payroll** | `(Headcount × AvgLoadedSalary) + cumulative recurring hire events` (unless overridden for that month) |
| **Net Cash Flow** | `GrossProfit − (Payroll + FixedOpEx + Marketing) + OneOffCashImpact` (`funding` = `+`, `capex`/`expense` = `−`) |
| **Cash Runway** | `(i − 1) + StartingCash / |NetCashFlow|` at the first month where `EndingCash ≤ 0` (`null` if cash-positive across horizon) |
| **Operating Break-Even** | First month `i` where `GrossProfit − TotalOpEx ≥ 0` |
| **Run-Rate ARR** | `FinalMonthRevenue × 12` |
| **Burn Multiple** | `TotalNetBurn / NetNewARR` over the selected horizon |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict)
- **Data & State:** TanStack Query v5, Zustand v5, Zod
- **Grid & Visualization:** TanStack Table v8, TanStack Virtual v3, Recharts, Tailwind CSS v4
- **Database & Real-Time:** Drizzle ORM, `@neondatabase/serverless`, Server-Sent Events (`/api/stream`)
- **Typography:** `Newsreader` (display), `Hanken Grotesk` (UI), `JetBrains Mono` (tabular figures)
- **Testing & CI:** Vitest, Playwright, GitHub Actions

---

## Getting Started & Environment Variables

Run locally with zero configuration (uses `.data/runway-studio.json` automatically):

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Optional | Neon Postgres connection string. When set, Drizzle ORM + Neon Serverless persist scenarios and notes in Postgres; when omitted, falls back to local JSON / in-memory storage. |
| `RUNWAY_DATA_FILE` | Optional | Custom path for the local JSON store (defaults to `.data/runway-studio.json`). |

### Neon Postgres Setup (Vercel Marketplace)

1. Connect a Neon database to the Vercel project (automatically sets `DATABASE_URL`).
2. Optionally push schema explicitly with `npm run db:push` (the app also auto-creates tables and seeds initial data on first request).
3. Verify `GET /api/health` returns `"storage": "neon-postgres"`.

---

## API Reference

| Endpoint | Methods | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Returns storage mode (`neon-postgres` or `local-json`) and scenario count |
| `/api/scenarios` | `GET`, `POST` | List all scenarios or create a new Zod-validated scenario |
| `/api/scenarios/[id]` | `GET`, `PATCH`, `DELETE` | Fetch, partially update, or delete a scenario (prevents deleting last remaining) |
| `/api/scenarios/[id]/duplicate` | `POST` | Clone an existing scenario with new event IDs |
| `/api/scenarios/[id]/comments` | `GET`, `POST` | List or post scenario assumption notes |
| `/api/stream` | `GET` | Server-Sent Events stream for live scenario, note, and presence updates |
| `/api/presence` | `POST` | Heartbeat endpoint updating active viewer count |

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Z` / `Cmd+Z` | Undo last scenario change (outside text inputs) |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo undone change |
| `Enter` | Commit inline ledger cell or numeric assumption input |
| `Escape` | Cancel inline edit, close **How it works** modal, or close **Notes** drawer |

---

## Scripts, Testing & CI

```bash
npm run dev         # Start local dev server (Turbopack)
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Vitest unit tests (20 tests across 4 suites)
npm run test:watch  # Vitest watch mode
npm run build       # Production Next.js build
npm run start       # Start production server
npm run test:e2e    # Playwright end-to-end suite (runs against port 3095)
npm run db:push     # Push Drizzle schema to DATABASE_URL
npm run test:all    # Typecheck + Vitest + production build
```

- **Vitest Unit Suites (20 tests):**
  - `src/lib/finance.test.ts` — cash chaining invariants, fractional runway, hiring/funding events, overrides, sensitivity matrix, CSV export
  - `src/lib/insights.test.ts` — fundraising buffer alerts, cash trough, churn/hiring levers, net MRR contraction
  - `src/lib/numberInput.test.ts` — currency/percent parsing, sanitization, bounds clamping
  - `src/server/store.test.ts` — CRUD lifecycle, duplication, comments, last-scenario deletion guard
- **Playwright E2E (`e2e/runway-studio.spec.ts`):** Verifies SSR hydration, How It Works modal, KPI formula tooltips, Insights stress-tests + Undo, Compare All table, FX & horizon switching, numeric assumption & event inputs, inline ledger editing + `Escape`/Undo/Redo, Notes drawer, and live `/share/[id]` boards.
- **CI Workflow Template:** Ready-to-use GitHub Actions workflow saved at `docs/github-actions-ci.yml` (move to `.github/workflows/ci.yml` when enabling Actions).

---

## Project Structure

```text
src/
  app/
    icon.svg                          # App Router SVG favicon
    layout.tsx                        # Google Fonts (Newsreader, Hanken Grotesk, JetBrains Mono)
    globals.css                       # Editorial palette tokens & slider styling
    page.tsx                          # SSR entry hydrating TanStack Query
    share/[id]/page.tsx               # Live read-only shareable board + dynamic metadata
    api/
      health/route.ts                 # Storage & health check
      presence/route.ts               # Live viewer heartbeat
      stream/route.ts                 # SSE real-time pub/sub endpoint
      scenarios/route.ts              # GET/POST scenarios
      scenarios/[id]/route.ts         # GET/PATCH/DELETE scenario
      scenarios/[id]/duplicate/       # POST clone scenario
      scenarios/[id]/comments/        # GET/POST scenario notes
  components/                         # Toolbar, KPI strip, InsightsPanel, HowItWorksModal,
                                      # AssumptionsSidebar, ChartsPanel, ProjectionGrid,
                                      # SensitivityMatrix, ScenarioComparisonTable, CommentsDrawer
  db/                                 # Drizzle schema & lazy Neon Postgres client
  hooks/                              # TanStack Query hooks + SSE cache synchronization
  lib/                                # Pure financial engine, insights engine, number parsing, queryKeys
  server/                             # Dual-mode store (Postgres/JSON), seed data, SSE hub
  store/                              # Zustand UI state + Undo/Redo snapshot stack
  types/                              # Shared Zod schemas & TypeScript models
e2e/
  runway-studio.spec.ts               # Playwright E2E user flow
docs/
  github-actions-ci.yml               # GitHub Actions CI template
drizzle.config.ts                     # Drizzle Kit configuration
```
