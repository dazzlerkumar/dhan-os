import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  boolean,
  date,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";

// ────────────────────────────────────────────────────────────
// Enums
// ────────────────────────────────────────────────────────────

export const categoryTypeEnum = pgEnum("category_type", ["fixed", "variable"]);
export const paymentKindEnum = pgEnum("payment_kind", [
  "upi",
  "debit",
  "credit",
  "cash",
]);
export const flowEnum = pgEnum("flow", ["income", "expense", "invest"]);
export const assetClassEnum = pgEnum("asset_class", [
  "savings",
  "fd_rd",
  "mutual_fund",
  "stock",
]);
export const liabilityKindEnum = pgEnum("liability_kind", ["loan", "other"]);
export const snapshotSourceEnum = pgEnum("snapshot_source", [
  "live_freeze",
  "backfill",
  "manual_edit",
]);
export const netWorthFlowDirectionEnum = pgEnum("net_worth_flow_direction", [
  "addition",
  "withdrawal",
]);
export const salaryPartitionKindEnum = pgEnum("salary_partition_kind", [
  "expense",
  "emi",
  "invest",
  "savings",
]);
export const txSourceEnum = pgEnum("tx_source", ["web", "shortcut"]);

// ────────────────────────────────────────────────────────────
// Categories
// `defaultType` is a SUGGESTION only — pre-fills the Fixed/Variable
// toggle when a transaction is created, but doesn't decide it. Real
// usage shows the same category (e.g. Entertainment: Spotify vs. a
// one-off movie) can be either, so the transaction itself carries
// the final flag, not the category.
// ────────────────────────────────────────────────────────────

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // "Grocery", "Electricity Bill", "Sibling Education"...
  defaultType: categoryTypeEnum("default_type").notNull().default("variable"),
  color: text("color"), // hex, matches the color-dot list in settings + chart legend
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

// ────────────────────────────────────────────────────────────
// Payment Methods
// One row per actual instrument, not per bank — "HDFC" alone isn't
// enough since you hold several HDFC-issued cards for different
// purposes (Swiggy CC, UPI CC, Paytm CC) plus a plain debit card.
// ────────────────────────────────────────────────────────────

export const paymentMethods = pgTable("payment_methods", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // "UPI", "HDFC Swiggy CC", "CSB Edge CC", "HDFC Premium Debit Card"
  issuer: text("issuer"), // "HDFC", "Axis", "CSB" — null for generic UPI
  kind: paymentKindEnum("kind").notNull(),
  color: text("color"), // hex, matches the color-dot list in settings
  statementDay: integer("statement_day"), // credit cards only, nullable otherwise
  dueDay: integer("due_day"),
  paymentMonthOffset: integer("payment_month_offset").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type NewPaymentMethod = typeof paymentMethods.$inferInsert;

// ────────────────────────────────────────────────────────────
// Credit Card Statements
// One row per billing cycle, mirroring your sheet's Credit Cards
// table (Spend / Generated / Paid Date / Rewards). `spend` can be
// computed live by summing transactions for that card + cycle, but
// it's stored here too — billing cycles rarely line up with calendar
// months, so a real cycle boundary needs to be recorded, not assumed.
// `generatedAmount`, `paidDate`, `rewards` stay manual — no bank sync.
// ────────────────────────────────────────────────────────────

export const creditCardStatements = pgTable(
  "credit_card_statements",
  {
    id: serial("id").primaryKey(),
    paymentMethodId: integer("payment_method_id")
      .notNull()
      .references(() => paymentMethods.id),
    cycleMonth: date("cycle_month").notNull(), // first of the month the cycle is attributed to
    ledgerMonth: text("ledger_month").notNull(),
    spend: numeric("spend", { precision: 12, scale: 2 }),
    generatedAmount: numeric("generated_amount", { precision: 12, scale: 2 }),
    paidDate: date("paid_date"),
    rewards: numeric("rewards", { precision: 12, scale: 2 }).default("0"),
  },
  (t) => ({
    uniqCycle: uniqueIndex("uniq_card_cycle").on(
      t.paymentMethodId,
      t.cycleMonth,
    ),
    ledgerMonthIdx: index("cc_stmt_ledger_month_idx").on(t.ledgerMonth),
  }),
);

// ────────────────────────────────────────────────────────────
// Transactions
// Income and expense share one table (flow: income | expense).
// `isFixed` lives HERE, not on the category — it's pre-filled from
// the chosen category's `defaultType` at creation time but fully
// editable, since the same category can be either depending on the
// specific transaction (Entertainment: Spotify vs. a movie ticket).
// `source` tags whether it came from the dashboard or the Shortcut.
//
// Editability: any month stays open indefinitely — this is a
// continuous ledger, not a closed-books-per-month model like the
// sheet's tabs. `updatedAt` exists so the UI can quietly flag "edited"
// on a row whose `updatedAt` differs from `createdAt`, in case you
// ever want to notice a stale month got touched — worth revisiting
// if that turns out to matter less than assumed here.
//
// Indexes: `date` and `categoryId` are the two things every dashboard
// query filters on (a month's transactions, a category's spend), so
// both get an index; `paymentMethodId` backs the /cards cycle-spend
// rollup. UUIDv7's time-ordered layout keeps these indexes tight on
// insert instead of fragmenting the way v4 PKs would at this row count.
// ────────────────────────────────────────────────────────────

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    clientId: text("client_id"),
    date: date("date").notNull(),
    ledgerMonth: text("ledger_month").notNull(),
    description: text("description").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(), // always positive; `flow` carries direction
    flow: flowEnum("flow").notNull().default("expense"),
    isFixed: boolean("is_fixed").notNull().default(false),
    categoryId: integer("category_id").references(() => categories.id), // null for income rows
    paymentMethodId: integer("payment_method_id").references(
      () => paymentMethods.id,
    ),
    recurringTemplateId: integer("recurring_template_id").references(
      () => recurringTemplates.id,
    ),
    note: text("note"),
    source: txSourceEnum("source").notNull().default("web"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    dateIdx: index("tx_date_idx").on(t.date),
    ledgerMonthIdx: index("tx_ledger_month_idx").on(t.ledgerMonth),
    categoryIdx: index("tx_category_idx").on(t.categoryId),
    paymentMethodIdx: index("tx_payment_method_idx").on(t.paymentMethodId),
    clientIdUnique: uniqueIndex("tx_client_id_unique").on(t.clientId),
  }),
);

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;

// ────────────────────────────────────────────────────────────
// Recurring Templates
// Your FIXED section (SIP, Electricity, Wifi, Spotify...) gets
// retyped every month by hand today. A template stores the shape of
// a recurring line so the dashboard can offer "log this month's SIP"
// as a one-tap action instead of a blank form. `amount` is nullable
// since some (Electricity) vary each month and some (Spotify) don't.
// ────────────────────────────────────────────────────────────

export const recurringTemplates = pgTable("recurring_templates", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(), // "SIP", "Electricity", "Spotify"
  amount: numeric("amount", { precision: 12, scale: 2 }), // null if it varies month to month
  categoryId: integer("category_id").references(() => categories.id),
  paymentMethodId: integer("payment_method_id").references(
    () => paymentMethods.id,
  ),
  isFixed: boolean("is_fixed").notNull().default(true),
  dayOfMonth: integer("day_of_month"), // for a reminder, not auto-posting
  active: boolean("active").notNull().default(true),
});

export type RecurringTemplate = typeof recurringTemplates.$inferSelect;
export type NewRecurringTemplate = typeof recurringTemplates.$inferInsert;

// ────────────────────────────────────────────────────────────
// Holdings
// Current balance per account/instrument, grouped by asset class.
// Use masked/last-4 labels (e.g. "••••4821") or nicknames only —
// never store full bank account, folio, demat, or PAN numbers.
// ────────────────────────────────────────────────────────────

export const holdings = pgTable(
  "holdings",
  {
    id: serial("id").primaryKey(),
    assetClass: assetClassEnum("asset_class").notNull(),
    institution: text("institution").notNull(),
    instrument: text("instrument").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    monthlySip: numeric("monthly_sip", { precision: 14, scale: 2 }),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    amountNonNegative: check(
      "holdings_amount_non_negative",
      sql`${t.amount} >= 0`,
    ),
    monthlySipNonNegative: check(
      "holdings_monthly_sip_non_negative",
      sql`${t.monthlySip} IS NULL OR ${t.monthlySip} >= 0`,
    ),
  }),
);

export type Holding = typeof holdings.$inferSelect;
export type NewHolding = typeof holdings.$inferInsert;

export const liabilities = pgTable(
  "liabilities",
  {
    id: serial("id").primaryKey(),
    kind: liabilityKindEnum("kind").notNull().default("loan"),
    institution: text("institution").notNull(),
    label: text("label").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    amountNonNegative: check(
      "liabilities_amount_non_negative",
      sql`${t.amount} >= 0`,
    ),
  }),
);

export type Liability = typeof liabilities.$inferSelect;
export type NewLiability = typeof liabilities.$inferInsert;

// ────────────────────────────────────────────────────────────
// Net Worth Snapshots
// Frozen monthly rollups decoupled from live holdings so past
// totals never drift when balances are updated later.
// `total` stores gross assets; `netWorth = total - liabilitiesTotal`.
// ────────────────────────────────────────────────────────────

export const netWorthSnapshots = pgTable(
  "net_worth_snapshots",
  {
    id: serial("id").primaryKey(),
    month: date("month").notNull().unique(),
    savingsTotal: numeric("savings_total", {
      precision: 14,
      scale: 2,
    }).notNull(),
    fdRdTotal: numeric("fd_rd_total", { precision: 14, scale: 2 }).notNull(),
    mfTotal: numeric("mf_total", { precision: 14, scale: 2 }).notNull(),
    stocksTotal: numeric("stocks_total", { precision: 14, scale: 2 }).notNull(),
    total: numeric("total", { precision: 14, scale: 2 }).notNull(),
    liabilitiesTotal: numeric("liabilities_total", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    netWorth: numeric("net_worth", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    remarks: text("remarks"),
    source: snapshotSourceEnum("source").notNull().default("live_freeze"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    monthFirstOfMonth: check(
      "nw_snapshots_month_first_day",
      sql`EXTRACT(DAY FROM ${t.month}) = 1`,
    ),
    grossTotalMatchesSum: check(
      "nw_snapshots_total_matches_sum",
      sql`${t.total} = ${t.savingsTotal} + ${t.fdRdTotal} + ${t.mfTotal} + ${t.stocksTotal}`,
    ),
    liabilitiesNonNegative: check(
      "nw_snapshots_liabilities_non_negative",
      sql`${t.liabilitiesTotal} >= 0`,
    ),
    netWorthMatchesDiff: check(
      "nw_snapshots_net_worth_matches_diff",
      sql`${t.netWorth} = ${t.total} - ${t.liabilitiesTotal}`,
    ),
  }),
);

export type NetWorthSnapshot = typeof netWorthSnapshots.$inferSelect;
export type NewNetWorthSnapshot = typeof netWorthSnapshots.$inferInsert;

export const netWorthFlows = pgTable(
  "net_worth_flows",
  {
    id: serial("id").primaryKey(),
    date: date("date").notNull(),
    direction: netWorthFlowDirectionEnum("direction")
      .notNull()
      .default("withdrawal"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    purpose: text("purpose").notNull(),
    holdingId: integer("holding_id").references(() => holdings.id, {
      onDelete: "set null",
    }),
    sourceLabel: text("source_label").notNull(),
    assetClass: assetClassEnum("asset_class"),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    amountPositive: check("nw_flows_amount_positive", sql`${t.amount} > 0`),
    dateIdx: index("nw_flows_date_idx").on(t.date),
  }),
);

export type NetWorthFlow = typeof netWorthFlows.$inferSelect;
export type NewNetWorthFlow = typeof netWorthFlows.$inferInsert;

export const salaryHistory = pgTable(
  "salary_history",
  {
    id: serial("id").primaryKey(),
    effectiveFrom: date("effective_from").notNull().unique(),
    monthlySalary: numeric("monthly_salary", {
      precision: 14,
      scale: 2,
    }).notNull(),
    label: text("label"),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    effectiveFirstDay: check(
      "salary_history_effective_first_day",
      sql`EXTRACT(DAY FROM ${t.effectiveFrom}) = 1`,
    ),
    salaryPositive: check(
      "salary_history_amount_positive",
      sql`${t.monthlySalary} > 0`,
    ),
  }),
);

export type SalaryHistoryRecord = typeof salaryHistory.$inferSelect;
export type NewSalaryHistoryRecord = typeof salaryHistory.$inferInsert;

// ────────────────────────────────────────────────────────────
// Goals (phase 2 — net-new, no equivalent in the sheet)
// ────────────────────────────────────────────────────────────

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
  targetDate: date("target_date").notNull(),
  inflationRate: numeric("inflation_rate", { precision: 5, scale: 2 }).default(
    "6.00",
  ),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ────────────────────────────────────────────────────────────
// API Tokens
// Auth for the Shortcuts endpoint, entirely separate from the
// dashboard's session login — the Shortcut never "logs in", it just
// sends a bearer token checked against tokenHash on every POST.
// ────────────────────────────────────────────────────────────

export const apiTokens = pgTable("api_tokens", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(), // "iPhone Back Tap"
  tokenHash: text("token_hash").notNull(),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    singleton: boolean("singleton").notNull().default(true).unique(),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    singletonCheck: check("users_singleton_true", sql`${t.singleton} = true`),
  }),
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index("sessions_user_idx").on(t.userId),
    expiresIdx: index("sessions_expires_idx").on(t.expiresAt),
  }),
);

export const salarySettings = pgTable(
  "salary_settings",
  {
    id: serial("id").primaryKey(),
    singleton: boolean("singleton").notNull().default(true).unique(),
    monthlySalary: numeric("monthly_salary", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    singletonCheck: check(
      "salary_settings_singleton_true",
      sql`${t.singleton} = true`,
    ),
  }),
);

export const salaryPartitions = pgTable("salary_partitions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  kind: salaryPartitionKindEnum("kind").notNull().default("expense"),
  isExpensePartition: boolean("is_expense_partition").notNull().default(false),
  color: text("color"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type SessionRecord = typeof sessions.$inferSelect;
export type NewSessionRecord = typeof sessions.$inferInsert;
