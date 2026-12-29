# Cashflow System Pattern & Billing Model

Authoritative product and domain spec for how `dhan-os` mirrors owner's personal monthly cashflow workflow without double-entry accounting or hardcoded card rules.

## 1. Core Principles

- **Operating-envelope ledger:** `/transactions` tracks monthly living spend against the configured **Expenses** salary partition (e.g. `₹50,000`), not raw full salary. Loan EMIs, long-term investments, and separate goal buckets live in **Salary Partitions** configured under `/settings`.
- **Single row, real purchase date:** Every transaction is stored once with its actual purchase `date` (e.g. `2026-08-20`, `2026-09-14`). Purchase dates are never altered to match the month a bill is paid.
- **Cash-settlement attribution via `ledger_month`:** Every transaction belongs to one budget tab (`ledger_month`, format `YYYY-MM`). Monthly ledger views, totals, category breakdowns, and remaining balance aggregate by `ledger_month`.
- **Entry timestamp via `created_at`:** Exact date-time a record was logged is preserved automatically by Postgres `created_at`. No separate manual entry-date column needed.
- **No credit card double-counting:** Paying a credit card bill is never entered as a debit expense line. Individual purchases carry the spend; `credit_card_statements` records statement totals, payment dates, and instant rewards/cashbacks.
- **Zero hardcoded cards or cycles:** Every credit card stores its own `statement_day`, `due_day`, and `payment_month_offset` in `payment_methods`.

## 2. Three Time Fields on `transactions`

| Field | Type | Meaning | Used For |
| --- | --- | --- | --- |
| `date` | `DATE` | Actual purchase date | Receipt lookup, card statement windows, future consumption forecasting |
| `ledger_month` | `TEXT` (`YYYY-MM`) | Budget tab absorbing this expense/income | Monthly ledger view, summary KPIs, category chart, operating balance |
| `created_at` | `TIMESTAMP` | Exact instant record was entered | Audit trail, tie-break ordering |

## 3. Credit Card Billing Cycle & `ledger_month` Rule

Each credit card in `payment_methods` (`kind = 'credit'`) configures:
- `statement_day` (`1–31`, clamped to month length in Feb/short months)
- `due_day` (`1–31`, informational/reminder)
- `payment_month_offset` (`integer`, default `0`):
  - `0`: bill paid in **same month** statement closes (e.g. statement closes on day `9`, paid around day `13`).
  - `1`: bill paid in **next month** after statement closes (e.g. statement closes on day `19`, paid around day `1–3` of next month).
  - `2`: bill paid **2 months** after statement closes (if a card has an extended grace window).

### Cycle Window Definition (Inclusive)

For statement closing in `cycle_month = YYYY-MM`:

```text
start = previous_statement_date + 1 day
end   = this_statement_date (inclusive)
```

Example with `statement_day = 19`, `cycle_month = 2026-09`:
- Previous statement date: `2026-08-19`
- This statement date: `2026-09-19`
- Window: `2026-08-20` through `2026-09-19` inclusive.

Example with `statement_day = 9`, `cycle_month = 2026-10`:
- Previous statement date: `2026-09-09`
- This statement date: `2026-10-09`
- Window: `2026-09-10` through `2026-10-09` inclusive.

### Auto-Routing Formula (`computeLedgerMonth`)

1. If payment method is `upi`, `debit`, `cash`, or null:
   - `ledger_month = date.slice(0, 7)`
2. If payment method is `credit` with `statement_day` set:
   - `statement_month = purchase_day > clamped_statement_day(date_year, date_month) ? month + 1 : month`
   - `ledger_month = statement_month + payment_month_offset`
3. If `statement_day` is missing on a credit card:
   - `ledger_month = date.slice(0, 7)`

### Context-Specific Assignment

| Capture Channel | `ledger_month` Rule |
| --- | --- |
| `/transactions` Quick Entry or Entry Mode (viewing month `M`) | Explicitly assigned to active tab `M` (`selectedMonth`). User picks back-dated purchase `date` (e.g. `2026-11-18` inside `2026-12`); row stays in `2026-12` showing purchase date `Nov 18, 2026`. |
| Apple Shortcuts (`POST /api/transactions/quick`) | No active tab; server auto-computes `ledger_month` via `computeLedgerMonth(date, paymentMethod)`. |
| Edit dialog (`TransactionDialog`) | Editable `Budget month` override (handles merchant posting delays across cycles). |

## 4. Credit Card Statements & Cashbacks

On `credit_card_statements`:
- `cycle_month`: calendar month statement closes (first day of month, `YYYY-MM-01`).
- `spend`: gross purchases in `[prevStatementDate + 1, thisStatementDate]`.
- `generated_amount`: actual bill due after instant credits/rewards.
- `paid_date`: date bill was paid from bank account.
- `rewards`: instant statement credit reducing bill due. Never also log statement cashback as a `flow = 'income'` transaction (prevents double-counting).
- `ledger_month`: `paid_date.slice(0, 7)` when `paid_date` is set; otherwise `cycle_month.slice(0, 7) + payment_month_offset`.

Monthly summary pulls `cashbacks = SUM(rewards)` where `credit_card_statements.ledger_month = selectedMonth`.

## 5. Salary Partitions (`/settings`)

Fixed rupee amounts are stored (avoids rounding drift when salary changes); percentages of salary and unallocated remainder are computed on display.

### Data Shape

- Single config row (`salary_settings`): `monthly_salary` (numeric `14,2`, e.g. `100000.00`).
- Rows (`salary_partitions`):
  - `id`: serial PK
  - `name`: text (`Expenses`, `Loan`, `Investments`, `Savings`, `Goal 1`, ...)
  - `amount`: numeric `14,2` (fixed rupee amount)
  - `is_expense_partition`: boolean (at most one active row marked `true` — drives `/transactions` baseline)
  - `sort_order`: integer
  - `active`: boolean

### Monthly Operating Balance Formulas

For active month `M` (`ledger_month = M`):

- `base_partition` = active `salary_partitions.amount` where `is_expense_partition = true` (default `0` if unconfigured)
- `extra_income` = `SUM(amount)` where `ledger_month = M AND flow = 'income'`
- `available` = `base_partition + extra_income`
- `fixed_expenses` = `SUM(amount)` where `ledger_month = M AND flow = 'expense' AND is_fixed = true`
- `variable_expenses` = `SUM(amount)` where `ledger_month = M AND flow = 'expense' AND is_fixed = false`
- `total_expenses` = `fixed_expenses + variable_expenses`
- `credit_spend` = `SUM(amount)` where `ledger_month = M AND flow = 'expense' AND payment_method.kind = 'credit'`
- `debit_spend` = `SUM(amount)` where `ledger_month = M AND flow = 'expense' AND (payment_method.kind != 'credit' OR payment_method_id IS NULL)`
- `cashbacks` = `SUM(rewards)` on `credit_card_statements` where `ledger_month = M`
- `remaining` = `available - total_expenses + cashbacks`

All sums execute via Postgres `SUM()` or integer paise (`Math.round(n * 100)`) — never raw JS floating-point addition.

## 6. Worked Example A: October 2026 (`ledger_month = '2026-10'`)

### Salary Partitions (Configured Once in `/settings`)

`monthly_salary = ₹1,00,000`

| Partition | Amount | Share of Salary | Role |
| --- | ---: | ---: | --- |
| Expenses | ₹50,000 | 50.0% | `is_expense_partition = true` (baseline on `/transactions`) |
| Loan | ₹18,000 | 18.0% | Separate fixed debt partition |
| Investments & Savings | ₹32,000 | 32.0% | Split across SIP / savings / goals as configured |

*(Exact split of the non-expense `₹50,000` is user-configured inside Settings.)*

### Card Configuration (Example Values Entered in Settings)

| Card | `statement_day` | `payment_month_offset` | Window for Oct 2026 | Typical Paid Date |
| --- | ---: | ---: | --- | --- |
| HDFC Swiggy | 19 | 1 | `2026-08-20` to `2026-09-19` | 3 Oct 2026 |
| HDFC Paytm | 19 | 1 | `2026-08-20` to `2026-09-19` | 3 Oct 2026 |
| Axis Flipkart | 9 | 0 | `2026-09-10` to `2026-10-09` | 12 Oct 2026 |
| Jupiter Edge | user-set | user-set | configured window | 3 Oct 2026 |

### Sample Entries Stored in October 2026 Tab

| Purchase `date` | `ledger_month` | Description | Amount | Type | Method | Note |
| --- | --- | --- | ---: | --- | --- | --- |
| `2026-08-19` | `2026-10` | GST | ₹7 | Variable | HDFC Paytm (Credit) | Posting-lag override to Oct |
| `2026-08-22` | `2026-10` | Tees | ₹398 | Variable | HDFC Swiggy (Credit) | Auto-routed to Oct |
| `2026-09-14` | `2026-10` | Instamart | ₹409 | Variable | HDFC Swiggy (Credit) | Auto-routed to Oct |
| `2026-09-18` | `2026-10` | Instamart | ₹254 | Variable | HDFC Swiggy (Credit) | Auto-routed to Oct |
| `2026-09-10` | `2026-10` | Flipkart Minutes | ₹397 | Variable | Axis Flipkart (Credit) | Auto-routed to Oct |
| `2026-09-24` | `2026-10` | Ticket to DEL | ₹1,251 | Variable | Axis Flipkart (Credit) | Auto-routed to Oct |
| `2026-10-04` | `2026-10` | Youtube | ₹299 | Fixed | Axis Flipkart (Credit) | Closes Oct 9, paid Oct 12 |
| `2026-10-05` | `2026-10` | Health Insurance | ₹1,348 | Variable | Axis Flipkart (Credit) | Closes Oct 9, paid Oct 12 |
| `2026-08-31` | `2026-10` | Monitor Bar | ₹804 | Variable | Jupiter Edge (Credit) | Paid Oct 3 |
| `2026-10-02` | `2026-10` | Abhishek | ₹10,000 | Fixed | UPI (Debit) | Paid immediately in Oct |
| `2026-10-11` | `2026-10` | Electricity | ₹1,861 | Fixed | UPI (Debit) | Paid immediately in Oct |
| `2026-10-01` | `2026-10` | Mount Fuji | ₹625 | Variable | UPI (Debit) | Paid immediately in Oct |
| `2026-10-10` | `2026-10` | Extra income | ₹2,500 | Income | Bank | Added to Oct expense pool |

### October 2026 Reconciliation

| Card Statement | `cycle_month` | `ledger_month` | Spend | Generated | Paid Date | Rewards |
| --- | --- | --- | ---: | ---: | --- | ---: |
| HDFC Swiggy | `2026-09-01` | `2026-10` | ₹5,145 | ₹4,728 | 3 Oct 2026 | ₹417 |
| HDFC Paytm | `2026-09-01` | `2026-10` | ₹7 | ₹7 | 3 Oct 2026 | ₹0 |
| Axis Flipkart | `2026-10-01` | `2026-10` | ₹7,593 | ₹7,198 | 12 Oct 2026 | ₹395 |
| Jupiter Edge | configured | `2026-10` | ₹804 | ₹804 | 3 Oct 2026 | ₹0 |
| HDFC UPI | — | `2026-10` | ₹0 | ₹0 | — | ₹0 |
| **Total** | | | **₹13,549** | **₹12,737** | | **₹812** |

Summary output for `month = 2026-10`:
- `base_partition` = `₹50,000`
- `extra_income` = `₹2,500`
- `available` = `₹50,000 + ₹2,500 = ₹52,500`
- `credit_spend` = `₹13,549`
- `debit_spend` = `₹32,737`
- `total_expenses` = `₹13,549 + ₹32,737 = ₹46,286` (`fixed = ₹12,160`, `variable = ₹34,126`)
- `cashbacks` = `₹417 + ₹395 = ₹812`
- `remaining` = `₹52,500 - ₹46,286 + ₹812 = ₹7,026`
- Actual bank outflow check: `₹32,737 (debit) + ₹12,737 (generated CC bills) = ₹45,474`; `₹52,500 - ₹45,474 = ₹7,026`. Exact match.

## 7. Worked Example B: December 2026 (`ledger_month = '2026-12'`)

- `base_partition` = `₹50,000`, `extra_income` = `₹0` → `available` = `₹50,000`
- Statements with `ledger_month = '2026-12'`:
  - HDFC Swiggy: spend `₹12,739`, generated `₹11,689`, paid `1 Dec`, rewards `₹1,050`
  - Axis Flipkart: spend `₹11,980`, generated `₹11,980`, paid `13 Dec`, rewards `₹0`
  - Jupiter Edge: spend `₹0`, generated `₹0`, rewards `₹0`
- `credit_spend` = `₹24,719`, `debit_spend` = `₹26,358`
- `total_expenses` = `₹51,077` (`fixed = ₹12,241`, `variable = ₹38,836`)
- `cashbacks` = `₹1,050`
- `remaining` = `₹50,000 - ₹51,077 + ₹1,050 = -₹27`
- Actual bank outflow check: `₹26,358 + ₹11,689 + ₹11,980 = ₹50,027`; `₹50,000 - ₹50,027 = -₹27`. Exact match.

## 8. Forecasting Note

Because every row retains its true purchase `date`, future analytics can toggle between:
- **Cashflow view** (`GROUP BY ledger_month`): matches monthly bank outflow and expense partition.
- **Consumption view** (`GROUP BY to_char(date, 'YYYY-MM')`): tracks true monthly usage for groceries, electricity, and recurring costs without billing-cycle shift.

## 9. Non-Goals (Current Slice)

- No double-entry ledger (debits/credits journal).
- No negative refund rows on `transactions` (`amount > 0` preserved; edit/delete original row or adjust statement `generated_amount`).
- No automatic bank/SMS scraping.
