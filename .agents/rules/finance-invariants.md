## Financial invariants
- Amount sign: `transactions.amount` always positive and finite (`Number.isFinite(n) && n > 0`); `flow` (`income` | `expense` | `invest`) carries direction.
- Flow separation: `invest` (SIP, MF, FD, stock) is capital allocation, never consumption expense. Savings surplus = `income - expense`; net cashflow = `income - expense - invest`.
- No double-counting: credit card swipe logs `expense` on card; card bill settlement must never count as a second expense. Flag self-transfers explicitly.
- Fixed vs variable: `transactions.isFixed` is authoritative for reporting; `categories.defaultType` is only creation-time suggestion.
- Exact money math: never sum monetary values with naive JS float `Number(a) + Number(b)`. Use SQL `SUM` on `numeric` columns or integer minor-unit (paise/cents) math.
- Zero/negative guards: protect savings rate, reward rate, and MoM diff % against division by zero or negative denominators (no `NaN` / `Infinity`).
- Cycle & date discipline: credit card billing cycles clamp short months (`statementDay` / `dueDay`) and use explicit `YYYY-MM-DD` / UTC arithmetic; watch IST (UTC+05:30) midnight edge cases.
- Immutability: `net_worth_snapshots` are frozen monthly rollups and must not drift when `holdings` are edited later.
- Privacy: never log or expose raw bank/card numbers, PAN, Aadhaar, OTP, CVV, `.env`, or API tokens. Label personal finance projections educational/analytical, not SEBI-registered advice.
