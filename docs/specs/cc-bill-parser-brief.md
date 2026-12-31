# Discovery Brief — Structured Credit Card Bill Parser & Auto-Fill

Status: Proposed next iteration (pre-Architecture Gate). Backfill complete (`2022-08` to `2026-12`).

- **Recommendation**: `BUILD SMALLER SLICE`
- **Horizon**: `Near-term`
- **Problem & User Moment**: Month-end CC bill reconciliation on `/cards` and `/transactions`. Missed Back Tap logs, merchant posting delays, and manual statement entry (`spend`, `generated_amount`, `rewards`) create drift and repetitive typing across active cards (`Swiggy`, `Flipkart`, `Edge`, `HDFC Paytm`, `HDFC UPI`).
- **Evidence**:
  - Backfill proved deterministic format-adapter parsing works reliably (`v1`/`v2`/`v3` sheet adapters achieved exact `₹0.00` parity).
  - Existing backend foundation already exists: `transactions.client_id` idempotency, `POST /api/transactions/batch` (up to 100 items, rate-limited), `computeLedgerMonth`, `computeStatementLedgerMonth`, and `credit_card_statements` upsert schema.
  - Core v1 non-goal preserved: manual file upload/paste of fixed structured formats is NOT live bank sync or SMS scraping.
- **Smallest Testable Slice**:
  - Parse **one** fixed structured statement format for **one** primary card (`Swiggy` or `Flipkart`) via pure domain adapter under `src/lib/`.
  - User picks target `ledger_month` (active month tab, e.g. `2027-01`) and uploads/pastes statement for that month.
  - Real purchase `date` preserved from statement line item; `ledger_month` assigned explicitly to selected month (matches manual tab entry rule in `cashflow-system-pattern.md`).
  - Preview table shows parsed line items, target `ledger_month`, proposed category (optional rule table), and **duplicate check** against existing `transactions` on same card across statement date window + selected `ledger_month` + amount.
  - User reviews/edits rows (toggle include/skip, category, `isFixed`) -> confirm writes only checked missing rows via idempotent `client_id` batch insert + updates matching `credit_card_statements` summary (`ledger_month` = selected month; `spend`, `generated_amount`, `rewards`).
  - Expand by adding one adapter per issuer (`HDFC`, `Axis`, `Jupiter/CSB`) once slice 1 proves accuracy.
- **Explicit Non-Goals**:
  - No bank login/OAuth, email/IMAP reading, SMS scraping, or background polling.
  - No LLM/OCR parsing of arbitrary unformatted PDFs or screenshots (fixed structured formats only).
  - No storing raw statement files, PDFs, statement passwords, full card numbers, CVV, or PAN in DB/logs/repo.
  - No automatic blind writes (always preview + explicit user confirm).
  - No double-counting bill payment rows or duplicating instant statement credits as `flow = 'income'`.
- **Hidden Cost / Complexity**:
  - **Finance Model**: distinguish purchase vs refund/credit/cashback/EMI/fee/bill-settlement lines; handle `transactions.amount > 0` invariant (flag refunds/reversals for manual handling or net adjustment).
  - **Domain**: deterministic per-issuer adapter registry (`parseHdfcStatement`, `parseAxisStatement`, `parseEdgeStatement`), date format normalization (DD/MM/YYYY, IST), exact integer-paise math, explicit `ledger_month` assignment to active month tab, fuzzy-safe duplicate scoring (`card + amount + date ±2 days` across statement window and selected `ledger_month`), mismatch warning if statement dates fall far outside selected month's expected card cycle.
  - **DB / Auth / API**: session-only preview/commit routes; reuse `transactions.client_id` uniqueness; decide whether PDF parsing runs client-side (zero server temp files, safer for passwords) or server-side in-memory.
  - **UI**: upload/dropzone + editable preview diff table (new vs matched/duplicate vs skipped/ignored) + statement summary reconciliation (`parsed sum` vs `statement total`).
  - **Self-Hosting**: zero extra infra, queues, or third-party paid APIs.
- **Success Check**: Month-end close for one CC statement drops to under 2 minutes with `₹0.00` discrepancy between card bill `generated_amount` and DhanOS `credit_card_statements` / `transactions`, and zero duplicate transactions.
- **Alternatives**:
  - Offline CLI script per statement (faster to build, works like backfill, good fallback for validating parser adapters before building UI).
  - Manual Quick Entry + `/cards` statement form (current baseline; acceptable for low-volume cards like `HDFC Paytm` / `HDFC UPI`).

## Open Inputs Before Gate 1 (Architecture)

1. Target format first: CSV/XLS export or structured PDF statement?
2. Which 1–2 cards first (highest monthly volume: `Swiggy` and `Flipkart`)?
3. Provide masked sample (zero card/account numbers, PAN, name, address) for each fixed issuer format.
4. Refund / negative-line policy: skip with flag vs adjust original purchase vs net inside `credit_card_statements.generated_amount`.
5. Merchant -> category suggestions: deterministic keyword map inside `/settings` or manual select during preview?
