import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const NORMALIZED_PATH = path.resolve(
  process.cwd(),
  "data/backfill/normalized.json",
);
const args = new Set(process.argv.slice(2));
const applyMode = args.has("--apply");
const createMissing = args.has("--create-missing");
const syncCategories = args.has("--sync-categories");
const onlyArg = process.argv.find((a) => a.startsWith("--months="));
const monthFilter = onlyArg
  ? new Set(
      onlyArg
        .slice("--months=".length)
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean),
    )
  : null;

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.slice(0, 7).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function normKey(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function fromPaise(paise) {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

function findMatch(name, map) {
  if (!name) return null;
  const k = normKey(name);
  if (map.has(k)) return map.get(k);
  const stripped = k.replace(/\s*(cc|card|credit card)$/i, "").trim();
  if (map.has(stripped)) return map.get(stripped);
  for (const [candidate, row] of map.entries()) {
    const candidateStripped = candidate
      .replace(/\s*(cc|card|credit card)$/i, "")
      .trim();
    if (candidateStripped === stripped) return row;
  }
  return null;
}

async function run() {
  if (!fs.existsSync(NORMALIZED_PATH)) {
    console.error(`Missing ${NORMALIZED_PATH}. Run extract.py first.`);
    process.exit(1);
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is missing in environment.");
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(NORMALIZED_PATH, "utf8"));
  const txs = monthFilter
    ? data.transactions.filter((t) => monthFilter.has(t.ledgerMonth))
    : data.transactions;
  const stmts = monthFilter
    ? data.statements.filter((s) => monthFilter.has(s.ledgerMonth))
    : data.statements;

  const sql = neon(databaseUrl);

  const dbCategories = await sql.query(
    `SELECT id, name, default_type FROM categories ORDER BY id`,
  );
  const dbMethods = await sql.query(
    `SELECT id, name, kind, payment_month_offset, active FROM payment_methods ORDER BY id`,
  );

  const catMap = new Map(dbCategories.map((c) => [normKey(c.name), c]));
  const methodMap = new Map(dbMethods.map((m) => [normKey(m.name), m]));

  const missingCats = new Set();
  const missingMethods = new Set();

  for (const tx of txs) {
    if (tx.categoryName && !findMatch(tx.categoryName, catMap)) {
      missingCats.add(tx.categoryName);
    }
    if (tx.paymentMethodName && !findMatch(tx.paymentMethodName, methodMap)) {
      missingMethods.add(tx.paymentMethodName);
    }
  }
  for (const stmt of stmts) {
    if (!findMatch(stmt.cardName, methodMap)) {
      missingMethods.add(stmt.cardName);
    }
  }

  console.log("=== DB Dimensions ===");
  console.log(
    "Existing categories:",
    dbCategories.map((c) => c.name),
  );
  console.log(
    "Existing payment_methods:",
    dbMethods.map((m) => `${m.name} (${m.kind}, active=${m.active})`),
  );
  console.log("=== Scope ===");
  console.log(
    JSON.stringify({
      mode: applyMode ? "APPLY" : "DRY_RUN",
      months: monthFilter ? Array.from(monthFilter).sort() : "ALL",
      transactions: txs.length,
      statements: stmts.length,
      missingCategories: Array.from(missingCats).sort(),
      missingPaymentMethods: Array.from(missingMethods).sort(),
    }),
  );

  if (missingCats.size > 0 || missingMethods.size > 0) {
    if (!applyMode || !createMissing) {
      console.log(
        "Update data/backfill/mapping.json to match existing DB names, or pass --apply --create-missing to insert missing ones.",
      );
      process.exit(applyMode ? 1 : 0);
    }
    for (const name of Array.from(missingCats).sort()) {
      const [created] = await sql.query(
        `INSERT INTO categories (name, default_type) VALUES ($1, 'variable') ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id, name, default_type`,
        [name],
      );
      catMap.set(normKey(created.name), created);
    }
    for (const name of Array.from(missingMethods).sort()) {
      const isCredit =
        !/^upi$/i.test(name) &&
        /(credit|hdfc|axis|jupiter|paytm|csb)/i.test(name);
      const kind = /^upi$/i.test(name) ? "upi" : isCredit ? "credit" : "debit";
      const active = name !== "Credit (Legacy)";
      const [created] = await sql.query(
        `INSERT INTO payment_methods (name, kind, active) VALUES ($1, $2, $3) RETURNING id, name, kind, payment_month_offset, active`,
        [name, kind, active],
      );
      methodMap.set(normKey(created.name), created);
    }
  }

  if (!applyMode) {
    console.log("Dry-run passed with zero unmapped dimensions.");
    return;
  }

  if (syncCategories) {
    let updatedTx = 0;
    const CHUNK = 100;
    for (let i = 0; i < txs.length; i += CHUNK) {
      const chunk = txs.slice(i, i + CHUNK);
      const values = [];
      const tuples = chunk.map((tx, idx) => {
        const cat = findMatch(tx.categoryName, catMap);
        const base = idx * 2;
        values.push(tx.clientId, cat ? cat.id : null);
        return `($${base + 1}::text, $${base + 2}::int)`;
      });

      const rows = await sql.query(
        `UPDATE transactions AS t
         SET category_id = v.category_id,
             updated_at = NOW()
         FROM (VALUES ${tuples.join(", ")}) AS v(client_id, category_id)
         WHERE t.client_id = v.client_id
           AND t.category_id IS DISTINCT FROM v.category_id
         RETURNING t.id`,
        values,
      );
      updatedTx += rows.length;
    }

    console.log(
      JSON.stringify({
        syncedCategories: true,
        transactionsChecked: txs.length,
        transactionsUpdated: updatedTx,
      }),
    );
    return;
  }

  const CHUNK = 100;
  let insertedTx = 0;
  for (let i = 0; i < txs.length; i += CHUNK) {
    const chunk = txs.slice(i, i + CHUNK);
    const values = [];
    const placeholders = chunk.map((tx, idx) => {
      const cat = findMatch(tx.categoryName, catMap);
      const method = findMatch(tx.paymentMethodName, methodMap);
      const base = idx * 10;
      values.push(
        tx.clientId,
        tx.date,
        tx.ledgerMonth,
        tx.description,
        tx.amount,
        tx.flow,
        tx.isFixed,
        cat ? cat.id : null,
        method ? method.id : null,
        "web",
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10})`;
    });

    const rows = await sql.query(
      `INSERT INTO transactions
         (client_id, date, ledger_month, description, amount, flow, is_fixed, category_id, payment_method_id, source)
       VALUES ${placeholders.join(", ")}
       ON CONFLICT (client_id) DO NOTHING
       RETURNING id`,
      values,
    );
    insertedTx += rows.length;
  }

  let insertedStmt = 0;
  for (const stmt of stmts) {
    const card = findMatch(stmt.cardName, methodMap);
    if (!card) continue;
    const offset = Number(card.payment_month_offset ?? 0);
    const cycleMonth = `${shiftMonth(stmt.ledgerMonth, -offset)}-01`;
    const rows = await sql.query(
      `INSERT INTO credit_card_statements
         (payment_method_id, cycle_month, ledger_month, spend, generated_amount, paid_date, rewards)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (payment_method_id, cycle_month) DO NOTHING
       RETURNING id`,
      [
        card.id,
        cycleMonth,
        stmt.ledgerMonth,
        stmt.spendPaise === null ? null : fromPaise(stmt.spendPaise),
        fromPaise(stmt.generatedPaise),
        stmt.paidDate,
        fromPaise(stmt.rewardsPaise),
      ],
    );
    insertedStmt += rows.length;
  }

  console.log(
    JSON.stringify({
      applied: true,
      transactionsAttempted: txs.length,
      transactionsInserted: insertedTx,
      transactionsSkippedConflict: txs.length - insertedTx,
      statementsAttempted: stmts.length,
      statementsInserted: insertedStmt,
      statementsSkippedConflict: stmts.length - insertedStmt,
    }),
  );
}

run().catch((err) => {
  console.error(
    "Load failed:",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
