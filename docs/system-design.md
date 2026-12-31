# Dhanos — System Design

*An open-source, self-hostable personal finance OS — track expenses via a phone back-tap, watch your net worth grow, without handing your money data to anyone else's server.*

A single-user personal finance admin panel replacing a 48-month Google Sheet, with Apple Shortcuts (Back Tap) as the primary capture channel.

## 1. Goals

- Replace two Google Sheet modules — monthly cashflow and net worth — with one app.
- Log an expense in under 10 seconds via a phone back-tap, no unlocking or app-opening required.
- Preserve the sheet's existing mental model (Fixed/Variable, credit card cycles, asset-class net worth) rather than inventing a new one.
- Single deploy, single service: Next.js on Vercel, nothing else to operate.

**Non-goals (v1):** multi-user support, bank/broker sync, budgeting alerts, goal planning (phase 2).

## 2. Architecture

```mermaid
flowchart LR
    subgraph Phone
        BT[Back Tap] --> SC[Shortcut: Amount + Category prompt]
    end
    SC -- POST /api/expenses + Bearer token --> API
    subgraph Vercel
        API[Next.js Route Handlers]
        UI[Next.js App Router pages]
        API --> DB[(Postgres — Neon)]
        UI --> DB
    end
    Browser[Dashboard in browser] -- session cookie --> UI
```

One Next.js app serves both the dashboard (session-authenticated) and the API (token-authenticated). No separate backend, no queue, no background jobs — every write is synchronous and small.

## 3. Tech Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) | Frontend + backend in one deploy, matches existing stack |
| DB | Postgres (Neon or Vercel Postgres) | Serverless-connection-friendly; relational fits the ledger + snapshot model |
| ORM | Drizzle | Lightweight, plain SQL-shaped, no edge-runtime friction |
| Styling | Tailwind | Already decided |
| Validation | Zod | One schema shared between dashboard form and `/api/expenses` |
| Dashboard auth | Signed session cookie (single user, no provider needed) | No multi-tenant complexity to justify Auth.js |
| Shortcut auth | Static bearer token, hashed at rest | Shortcuts can't do interactive login flows |
| Charts | Recharts | Matches sheet's bar/line charts |

## 4. Data Model

Full schema already drafted (`schema.ts`) — summarized here:

```mermaid
erDiagram
    categories ||--o{ transactions : classifies
    payment_methods ||--o{ transactions : "paid via"
    payment_methods ||--o{ credit_card_statements : "billed on"
    holdings }o--|| net_worth_snapshots : "rolls up into (monthly)"
    goals ||--o{ holdings : "claims from (phase 2)"
```

Key decisions (recap, since these drive the API shape):

- **Fixed/Variable** lives on `categories.type`, not per-transaction.
- **Income** is a `transactions` row with `flow = 'income'`, not a hand-typed monthly figure — monthly income becomes `SUM(amount) WHERE flow='income'`.
- **Credit card cycle spend** is stored per `cycleMonth`, not purely derived, because billing cycles don't align to calendar months.
- **Net worth snapshots** are frozen monthly rows, independent of current `holdings` values, so history doesn't drift when a holding is corrected later.

## 5. API Design

All routes under `app/api/`. Two auth modes, never mixed:

| Route | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/expenses` | POST | Bearer token | Shortcut's quick-add target |
| `/api/expenses` | GET | Session | Dashboard ledger fetch (filters via query params) |
| `/api/expenses/:id` | PATCH / DELETE | Session | Edit/delete a transaction |
| `/api/categories` | GET/POST | Session | Manage category list |
| `/api/payment-methods` | GET/POST | Session | Manage UPI/cash/cards |
| `/api/cards/:id/statements` | GET/POST | Session | Log a statement cycle |
| `/api/holdings` | GET/PATCH | Session | Update a holding's current amount |
| `/api/net-worth/snapshot` | POST | Session | Freeze current holdings into a monthly snapshot |
| `/api/tokens` | GET/POST/DELETE | Session | Issue/revoke Shortcut tokens |

`POST /api/expenses` request body (what the Shortcut sends):

```json
{
  "amount": 250,
  "category": "Grocery",
  "note": "Zepto",
  "paymentMethod": "UPI"
}
```

Server resolves `category`/`paymentMethod` by name to their IDs, defaults `date` to today and `flow` to `expense`, validates with the shared Zod schema, inserts, returns `201`.

## 6. Apple Shortcuts Flow

1. Settings → Accessibility → Touch → Back Tap → Double Tap → assign Shortcut.
2. Shortcut: "Ask for Input" (Number) → "Choose from Menu" (categories, hardcoded or pulled once via a GET) → "Get Contents of URL" set to POST, JSON body from the two prior steps, header `Authorization: Bearer <token>`.
3. Token is generated once from `/settings`, pasted into the Shortcut, never rotated unless compromised.
4. Failure handling: if the POST fails (offline, bad token), Shortcut shows a native alert — no retry queue in v1, logged manually if missed.

## 7. Pages

| Route | Purpose |
| --- | --- |
| `/` | Monthly dashboard — income/fixed/variable/savings, credit/debit split, category chart |
| `/transactions` | Filterable ledger, inline edit |
| `/cards` | Per-card cycle spend, statement, paid date, rewards |
| `/net-worth` | Holdings by asset class + growth trend |
| `/goals` | Phase 2 |
| `/settings` | Categories, payment methods, cards, API tokens, CSV import |
| `/login` | Session auth |

## 8. Migration (Backfill Completed)

Historical Google Sheets backfill completed on `2027-01-01` via offline idempotent CLI scripts (`scripts/backfill/extract.py` + `scripts/backfill/load.mjs`) instead of a `/settings` CSV uploader. Pre-backfill portable `pg_dump` snapshot taken outside repo before write.

Scope loaded:
- **Range**: `2022-08` to `2026-12` (42 monthly tabs; 11 months absent in source workbook).
- **Template adapters**: `v1` (`Aug 22`–`Aug 25`, 26 tabs), `v2` (`Sep 25`–`Mar 26`, 7 tabs), `v3` (`Apr 26`–`Dec 26`, 9 tabs).
- **Volume**: `2,942` transactions (`source = 'web'`, explicit `ledger_month = tab YYYY-MM`, deterministic `client_id = gsheet_<YYYYMM>_r<row>`) and `55` `credit_card_statements` rows.
- **Mapping rules**:
  - `flow = 'invest'` separated from consumption `expense` (`Invested`, `Invest/Savings`, `Invest` -> `Investments & SIP`).
  - Existing DB `categories` and `payment_methods` reused; missing legacy credit cards created (`HDFC Paytm`, `HDFC UPI` active; `Credit (Legacy)` with `active = false`).
  - Explicit `Sibling Education` override (`75` rows, excluding clothing/recharges/medical/`Abhishek Grocery`) and standalone `Personal Interests` (`23` rows).
  - `CC Bill` lump-sum rows in `v1` (`Apr 24`–`May 25`) retained as `expense` (no itemized swipes in source tabs).
  - `rewards` kept `0.00` for `v2` and pre-`Sep 26` `v3` months lacking `Rewards` column.
- **Skipped / excluded**: `MAIN` tab (raw account numbers + net worth), `Jan 27`, hidden `Alag`, 1 shifted non-tx row (`Nov 23` R40), 1 zero-amount row (`Sep 25` R23).
- **Extra income cells**: summary-only deltas outside tx rows flagged for manual add (`Oct 26` `+₹2,500`, `Nov 26` `+₹3,000`; `Nov 25` `+₹2,808` was prior-month carryover).
- **Self-hoster CSV UI importer**: deferred (not needed for owner migration).

## 9. Next Iteration — Credit Card Bill Parser & Auto-Fill

Next planned slice: month-scoped upload/paste of fixed structured credit card bills (CSV/PDF/statement exports per card issuer). User selects target `ledger_month`, applies statement document to that month, parses deterministically into preview rows (real purchase `date` preserved; `ledger_month` locked to selected month), reconciles/dedups against already-logged Shortcut/manual transactions, and auto-fills missing transactions + matching `credit_card_statements` row (`spend`, `generated_amount`, `rewards`).

See [cc-bill-parser-brief.md](specs/cc-bill-parser-brief.md) for PM discovery brief, non-goals, privacy rules, and smallest testable slice.

## 10. Open Source / Self-Hosting

Each self-hoster runs their own deploy, so the app stays single-user per instance — no multi-tenancy needed. What does change:

- **First-run setup flow** — on first load, if no admin user exists, show a setup screen to create one, instead of baking credentials into an env var.
- **Currency/locale as a setting** — stored in a `settings` table, defaults to INR, editable in `/settings`, not hardcoded ₹ in the UI.
- **Generic seed data** — a sensible default category/payment-method list, fully editable/deletable, not personal categories baked into a migration.
- **`.env.example` + README** with a "Deploy to Vercel" button; Neon's Vercel integration can provision the Postgres DB as part of that same flow.
- **License: MIT**, recommended default — simpler and more inviting for a personal-scale tool. AGPL is the alternative only if preventing someone from re-hosting it as a paid SaaS without contributing back matters; Firefly III uses AGPL for that reason.
- **Rate-limit `/api/expenses`** — a leaked or guessed token is a more realistic risk once the code and setup docs are public.

## 11. Open Questions

- Retroactive income across all 42 backfilled months? Deferred; only `Oct 26` (`+₹2,500`) and `Nov 26` (`+₹3,000`) summary-cell deltas flagged for manual/SQL entry.
- Should Shortcut category menu be static (fast, manual update on category change) or fetched live via `GET` on each run?
- Net worth snapshot: manual `freeze` / `backfill` shipped; evaluate scheduled auto-freeze later.
- MIT vs AGPL — confirm before first public commit.
- CC bill parser v1: confirm first target issuer/format (CSV vs PDF) and whether statement PDFs are password-protected (handle unlock client-side only; never persist passwords or raw PDFs).

## 12. Known Doc Drift (vs Live Code)

- `categories.type` in Section 4 is superseded by `transactions.isFixed` (`categories.defaultType` is creation-time suggestion only).
- `/api/expenses` in Section 5 is implemented under `/api/transactions` (incl. `/quick` and `/batch`).
- `net_worth_snapshots` and `salary_partitions` are already live in `src/db/schema.ts`.