# Dashboard (`/`) — Specification

## 1. Purpose

Daily 10-second pulse and wealth command center. Combines monthly operating-envelope cashflow, live net worth snapshot, pending credit card/recurring actions, and 6M/12M spend trend on single view. Does not replace `/transactions`, `/cards`, or `/net-worth` — links straight to them for deep edits.

Supersedes draft layout/tokens in `docs/design-dashboard-ui.md` ("Loud Analytics" reference). `src/app/globals.css` OKLCH tokens are authoritative.

## 2. Primary User Moments

- **Mid-month burn check:** remaining budget inside active `ledger_month` expense partition after fixed, variable, credit, debit, and statement cashbacks.
- **Month-end close / bill check:** pending credit card statements, unlogged recurring bills, stale holdings, unfrozen monthly snapshot.
- **Wealth trajectory check:** live net worth, latest snapshot delta, quick jump to `/net-worth`.
- **Fast capture:** primary CTA opens quick-log dialog or jumps to `/transactions?mode=entry`.

## 3. Explicit Non-Goals (Cut / Deferred)

- No hourly/weekday activity heatmap (`transactions.date` is `DATE` only; `createdAt` logs entry time, not spend time).
- No `Transfer` / `Request` buttons (no bank rail).
- No `Products` / generic volume bars from reference mockup.
- No multi-user greeting (`Welcome back, <name>` placeholder) or hardcoded USD/hex palette.
- No widgets for unbuilt pages (`/goals`, `/reports`, `/notifications`); header cleanup handled separately.
- No `invest` counted as consumption expense.

## 4. Aesthetic Direction: Refined Obsidian Desk

Matches `/net-worth` visual craft using `src/app/globals.css` tokens (light + `.dark` parity, contrast >= 4.5:1):

- **Typography:** Outfit (`--font-outfit`) for headings/labels; `font-mono tabular-nums` for amounts, percentages, cycle figures, and dates.
- **Palette:** `--background` canvas, `--card` elevated surfaces, `--border` hairlines. Ambient `--primary` (violet) glow restricted to hero card top-left corner. `--chart-1` violet, `--chart-2` orange (`--accent`), `--chart-3` mint (inflow/surplus), `--chart-4`/`--chart-5` category fallbacks. State always paired with sign (`+`/`-`), icon, or label — never color-only.
- **Privacy:** Header **Hide Amounts** toggle reuses same `localStorage` convention (`dhan-os:net-worth:hide-amounts` or shared key `dhan-os:hide-amounts` — standardize key across both pages during implementation) to mask `₹` values as `₹••••••` and hide exact tooltips.
- **Motion:** Single orchestrated staggered rise (`animate-nw-rise`, short `animation-delay` steps across rows). Zero motion under `prefers-reduced-motion`.
- **Mobile:** Tap targets >= 44px; responsive single-column stack below `lg`; zero horizontal page overflow.

## 5. Layout Architecture

```text
+------------------------------------------------------------------------------+
| Header Row: "Dashboard" + active month pill   | Hide | Month | + Log Tx      |
+------------------------------------------------------------------------------+
| Hero Band (12-col asymmetric, single rounded-3xl card with subtle glow):     |
| [Cols 1-5: Remaining Budget + % left + pace bar] | [Cols 6-12: 3 hairline    |
|                                                  |  cells: Available, Spent  |
|                                                  |  (Fixed/Var + CC/Bank),   |
|                                                  |  Live Net Worth + delta]  |
+------------------------------------------------------------------------------+
| Attention Strip (conditional, renders only when items > 0):                  |
| [Pending CC statements]  [Unlogged recurring bills]  [Stale holdings/freeze] |
+------------------------------------------------------------------------------+
| Analytics Row (12-col asymmetric: 8 / 4):                                    |
| [Cols 1-8: Cashflow Trend (6M | 12M)           ] | [Cols 9-12: Top Category  |
|  Spent vs Budget bars/line + Net Worth sparkline |  Mix + horizontal bars]   |
+------------------------------------------------------------------------------+
| Bottom Row (12-col asymmetric: 7 / 5):                                       |
| [Cols 1-7: Recent Transactions (latest 6 rows) ] | [Cols 8-12: Monthly Action|
|  Desc · Category pill · Method · ±₹Amount        |  Queue (pending cards +   |
|                                                  |  one-tap recurring log)]  |
+------------------------------------------------------------------------------+
| Footer note: Analytical tracking only — not SEBI-registered advice.          |
+------------------------------------------------------------------------------+
```

### Section Details

1. **Header Row**
   - Left: `Dashboard` heading (`2xl/3xl font-semibold`), active `ledger_month` subtitle (`e.g. December 2026 · Operating envelope`).
   - Right: Privacy toggle (`Hide` / `Show`), Month selector (`YYYY-MM`, options from `/api/transactions/months` + current IST month), primary `+ Log` button (opens existing `TransactionDialog` or routes to `/transactions?mode=entry`).

2. **Hero Band (`rounded-3xl border bg-card`)**
   - **Left (Cols 1-5) — Remaining Budget:**
     - Primary KPI: `remaining = available - fixed - variable + cashbacks`.
     - Badge: `% left` (guarded when `available <= 0`; show `No budget set` link to `/settings?tab=salary-partitions`).
     - Thin pace bar comparing `spendProgress = (totalExpenses - cashbacks) / available` vs `monthElapsedPct` (current IST day / days in selected month; hidden for past/future months). Marker tick shows day-of-month pace.
     - Subline: cashback inclusion note when `cashbacks > 0`.
   - **Right (Cols 6-12) — 3 Hairline-Divided Cells:**
     - `Available`: `basePartition + extraIncome` (links to `/transactions`).
     - `Total Spent`: `fixedExpenses + variableExpenses` with compact `Fixed / Variable` ratio and `Card / Bank` split (`links to /transactions`).
     - `Live Net Worth`: current `netWorth` + latest snapshot delta `%` / MoM sign badge (links to `/net-worth`). Shows `—` if no snapshots exist.

3. **Attention Strip (Conditional)**
   - Renders sleek horizontal pill/row strip only when any alert exists for selected month (no empty banner noise):
     - `N pending CC statement(s)` → link `/cards`
     - `N unlogged recurring bill(s)` → scroll/focus Action Queue
     - `N stale holding(s)` → link `/net-worth`
     - `Month snapshot not frozen` (only on current IST month after day 25, or when zero snapshots exist) → link `/net-worth`

4. **Analytics Row (Cols 8 / 4)**
   - **Cashflow Trend (Cols 1-8):**
     - Segmented toggle: `6M` | `12M` (default `6M`).
     - Recharts `ComposedChart`: rounded vertical bars for monthly `totalExpenses` (split or stacked `fixedExpenses` + `variableExpenses` in `--chart-1` / `--chart-2`), dashed reference/line for `available` budget envelope.
     - Toggle pill or compact footer strip: **Net Worth Sparkline** (aligned over same `6M` / `12M` window from frozen `net_worth_snapshots`, `--chart-3`) so wealth trend reads alongside burn without crowding primary axis.
     - Custom tooltip: exact INR values (masked when `hideAmounts` active), net remaining, cashbacks.
     - Empty/1-month state: clean dashed card prompting entry/backfill instead of lonely single bar.
   - **Top Category Mix (Cols 9-12):**
     - Top 5 expense categories for selected `ledger_month` + grouped `Other` row if > 5 categories.
     - Thin proportional bars using category DB color fallback to `--chart-1..5`.
     - Clicking row routes to `/transactions?month=YYYY-MM&categoryId=<id>` (future/optional query support; fallback `/transactions`).

5. **Bottom Row (Cols 7 / 5)**
   - **Recent Transactions (Cols 1-7):**
     - Latest 6 rows for selected `ledger_month` ordered by `date DESC, id DESC`.
     - Columns: Description (+ `Fixed` subtle tag if `isFixed`), Category pill with dot, Payment method (compact), signed mono amount (`+` mint for `income`, `-` neutral for `expense`, neutral badge for `invest`).
     - Header action: `View all →` linking to `/transactions`.
   - **Action Queue (Cols 8-12):**
     - Compact two-group panel:
       - **Unlogged recurring** (active `recurringTemplates` with no `transactions` row matching `recurringTemplateId` in selected `ledger_month`): one-tap `Log` calling existing `POST /api/recurring-templates/[id]/log` (disabled/routes to edit if `amount` is null).
       - **Pending card statements** (`pendingStatement === true` from `/api/cards?active=true`): card name, cycle spend, link to `/cards`.
     - Clean positive empty state when all caught up (`All caught up for <Month>`).

## 6. API Contract

### New Endpoint: `GET /api/transactions/trend`

Session-authenticated (`getSession()` → `401`). Lightweight multi-month rollup replacing N× `/api/transactions/summary` calls.

- **Query params:**
  - `months`: `6` | `12` (default `6`, Zod validated)
  - `endMonth`: optional `YYYY-MM` (defaults to `getCurrentMonthIST()`, validated with `parseMonthRange`)
- **Aggregation rules (exact SQL / integer paise):**
  - Query `transactions` where `ledger_month IN (...)` grouped by `ledger_month, flow, is_fixed` using SQL `SUM(amount)`.
  - Query `credit_card_statements` where `ledger_month IN (...)` grouped by `ledger_month` using SQL `SUM(rewards)`.
  - Fetch active `salary_partitions` row where `is_expense_partition = true` once for baseline `basePartition`. (Note: baseline reflects current configured partition; label tooltip accordingly since historical partition changes are not versioned in DB.)
  - Exclude `flow = 'invest'` from `fixedExpenses` and `variableExpenses`; include separate `investTotal` field for transparency.
- **Response (`200`):**

```ts
interface CashflowTrendPoint {
  month: string; // YYYY-MM
  label: string; // e.g. "Oct 26"
  basePartition: string;
  extraIncome: string;
  available: string;
  fixedExpenses: string;
  variableExpenses: string;
  totalExpenses: string;
  investTotal: string;
  cashbacks: string;
  remaining: string;
}

interface CashflowTrendResponse {
  endMonth: string;
  months: number;
  points: CashflowTrendPoint[];
}
```

### Reused Endpoints (Parallel Client or Server Fetch)

- `GET /api/transactions/months` — month selector options
- `GET /api/transactions/summary?month=YYYY-MM` — hero KPIs
- `GET /api/transactions/category-breakdown?month=YYYY-MM` — top category mix
- `GET /api/transactions?month=YYYY-MM&page=1&limit=6&sortBy=date&sortDir=desc` — recent transactions
- `GET /api/cards?active=true` — pending CC statements + cycle spend
- `GET /api/net-worth/summary` — live net worth + stale holdings + snapshot delta
- `GET /api/net-worth/snapshots` — net worth sparkline points
- `GET /api/recurring-templates` — recurring list (paired with small check for unlogged IDs)

Note: checking unlogged recurring templates cleanly requires either:
- Option A: add optional `?month=YYYY-MM` query param to `GET /api/recurring-templates` returning `loggedInMonth: boolean` (minimal change, zero duplicate rows).
- Option B: fetch all month transactions (already avoided by pagination `limit=6`).
Recommend **Option A** (add optional `month` param to `GET /api/recurring-templates`, backwards-compatible when omitted).

## 7. Financial & Security Invariants

- All money math uses SQL `SUM` on `numeric` columns or integer paise helpers — never naive JS float summing.
- `remaining = available - fixedExpenses - variableExpenses + cashbacks`.
- `invest` flow never folded into `totalExpenses`.
- Guard all rates/percentages (`remainingPct`, `spendProgress`, `diffPct`) against `<= 0` denominators (`null` → `—` or fallback label, never `NaN`/`Infinity`).
- Use `getCurrentMonthIST()` consistently for default month and month-pace marker.
- Every endpoint checks `getSession()` first and validates query params with Zod / `parseMonthRange`.
- Zero sensitive identifiers rendered; privacy mask covers hero, cards, charts, tooltips, and recent transactions.
- Disclaimer footer: `Analytical tracking only — not SEBI-registered investment or tax advice.`

## 8. File Ownership (Next Implementation Slice)

- **Backend (`backend-security-engineer`):**
  - `src/app/api/transactions/trend/route.ts` (new)
  - `src/app/api/recurring-templates/route.ts` (optional `?month=YYYY-MM` returning `loggedInMonth`)
- **Domain/Types (`domain-engineer`):**
  - `src/types/transactions.ts` (add `CashflowTrendPoint`, `CashflowTrendResponse`)
  - `src/lib/dates.ts` or helper for IST month range generation (`buildMonthSequence(endMonth, count)`)
- **UI (`ui-engineer`):**
  - `src/app/(main)/page.tsx`
  - `src/app/(main)/_components/dashboard-header.tsx`
  - `src/app/(main)/_components/dashboard-hero.tsx`
  - `src/app/(main)/_components/attention-strip.tsx`
  - `src/app/(main)/_components/cashflow-trend-card.tsx`
  - `src/app/(main)/_components/category-mix-card.tsx`
  - `src/app/(main)/_components/recent-transactions-card.tsx`
  - `src/app/(main)/_components/action-queue-card.tsx`

## 9. Success Check

- Loads `/` with zero console errors, zero `NaN`/`Infinity`, clean empty/1-month states.
- Hero remaining balance matches `/transactions` summary for identical `ledger_month` to exact paise.
- Net worth figure matches `/net-worth` summary.
- One-tap recurring log updates hero KPIs, recent list, and trend chart immediately without full page reload.
- Passes `npm run lint` (Biome) and `npm run build`, renders cleanly in light + `.dark` themes at desktop (`1280px+`) and mobile (`375px`).

## 10. Open Follow-Ups (Separate Slices)

- Header cleanup: remove or mark stub links (`/goals`, `/reports`, `/notifications`) and wire inert search button.
- Doc drift cleanup: update `docs/system-design.md` (`transactions.isFixed`, `/api/transactions`, `/api/net-worth/*`) and mark `docs/design-dashboard-ui.md` superseded.
- Historical expense-partition versioning (only if user changes partition often and wants exact historical budget lines on trend chart).
