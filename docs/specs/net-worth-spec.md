# Net Worth Module — Specification

## 1. Purpose

Track balances across asset classes, outstanding liabilities (excluding unpaid credit card bills), salary history (feeding Settings → Salary Partitions), zero-repetition monthly savings flow (auto SIP + salary account leftover + manual extras − withdrawals), and monthly Net Worth snapshots.

Decoupled from `/transactions`: expense ledger runs on configured expense partition only; `invest` and `savings` entries never auto-mutate `holdings` or `net_worth_snapshots`.

## 2. Data Model

- **`holdings`**: `id`, `asset_class` (`savings` | `fd_rd` | `mutual_fund` | `stock`), `institution`, `instrument` (masked label / nickname / fund / ticker), `amount >= 0`, `monthly_sip >= 0` (nullable — drives Auto SIP), `updated_at`.
- **`liabilities`**: `id`, `kind` (`loan` | `other`), `institution`, `label` (masked), `amount >= 0` (principal outstanding), `updated_at`. Unpaid credit card bills excluded by design.
- **`net_worth_snapshots`**: `id`, `month` (unique `YYYY-MM-01`), `savings_total`, `fd_rd_total`, `mf_total`, `stocks_total`, `total` (gross assets), `liabilities_total >= 0`, `net_worth` (`total - liabilities_total`), `remarks`, `source` (`live_freeze` | `backfill` | `manual_edit`), `created_at`, `updated_at`.
- **`net_worth_flows`**: generalized non-mutating event log with `direction` (`addition` | `withdrawal`), `date`, `amount > 0`, `purpose`, `holding_id` (nullable FK `ON DELETE SET NULL`), `source_label` (frozen masked label), `asset_class` (nullable), `note`, `created_at`. Never auto-mutates holding balances or past snapshots.
- **`salary_history`**: `id`, `effective_from` (unique `YYYY-MM-01`), `monthly_salary > 0`, `label`, `note`, `created_at`, `updated_at`. Latest row by `effective_from` drives `salary_settings.monthly_salary` and Settings → Salary Partitions.

## 3. Monthly Savings Flow Formulas

- `Auto SIP` = `SUM(holdings.monthly_sip)`
- `Salary Account Leftover` = `currentSalary - SUM(active salary_partitions.amount) - Auto SIP`
- `Expected Monthly Addition` = `Auto SIP + Salary Account Leftover`
- `Net Monthly Flow` = `Expected Monthly Addition + currentMonthAdditions - currentMonthWithdrawals`

## 4. API (Session-Authenticated)

- `GET /api/net-worth/summary`
- `GET / POST /api/net-worth/holdings` & `PATCH / DELETE /api/net-worth/holdings/[id]`
- `GET / POST /api/net-worth/liabilities` & `PATCH / DELETE /api/net-worth/liabilities/[id]`
- `GET / POST /api/net-worth/snapshots` (`mode: "freeze" | "backfill"`, `409` on duplicate month) & `PATCH / DELETE /api/net-worth/snapshots/[month]`
- `GET / POST /api/net-worth/flows` & `PATCH / DELETE /api/net-worth/flows/[id]`
- `GET / POST /api/net-worth/salary-history` (`409` on duplicate `effective_from`) & `PATCH / DELETE /api/net-worth/salary-history/[id]`
- `GET /api/salary-partitions` reads current salary from latest `salary_history` row (fallback to `salary_settings`).

## 5. Privacy Rules

- Long digit runs auto-masked (`••••1234`), PAN / ≥9-digit warning shown on input, header **Hide Amounts** toggle masks all `₹` values and account labels.
- Analytical tracking only; not SEBI-registered investment or tax advice.
