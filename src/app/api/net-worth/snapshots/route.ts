import { asc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { holdings, liabilities, netWorthSnapshots } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  computeShortMonthLabel,
  enrichSnapshots,
  isPgUniqueViolation,
  subtractDecimalStrings,
  sumDecimalStrings,
} from "@/lib/net-worth";
import { createSnapshotSchema } from "@/lib/validations/net-worth";
import type { AssetClass } from "@/types/net-worth";

export async function GET() {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(netWorthSnapshots)
    .orderBy(asc(netWorthSnapshots.month));

  return NextResponse.json(enrichSnapshots(rows), { status: 200 });
}

export async function POST(request: Request) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createSnapshotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const [existing] = await db
    .select({ id: netWorthSnapshots.id })
    .from(netWorthSnapshots)
    .where(eq(netWorthSnapshots.month, data.month))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      {
        error: `A snapshot for ${computeShortMonthLabel(data.month)} already exists. Edit it explicitly to make corrections.`,
      },
      { status: 409 },
    );
  }

  let savingsTotal = "0.00";
  let fdRdTotal = "0.00";
  let mfTotal = "0.00";
  let stocksTotal = "0.00";
  let liabilitiesTotal = "0.00";
  let source: "live_freeze" | "backfill" = "live_freeze";

  if (data.mode === "freeze") {
    const [groupedHoldings, liabilityRows] = await Promise.all([
      db
        .select({
          assetClass: holdings.assetClass,
          total: sql<string>`COALESCE(SUM(${holdings.amount}), 0)::text`,
        })
        .from(holdings)
        .groupBy(holdings.assetClass),
      db
        .select({
          total: sql<string>`COALESCE(SUM(${liabilities.amount}), 0)::text`,
        })
        .from(liabilities),
    ]);

    const classTotals: Record<AssetClass, string> = {
      savings: "0.00",
      fd_rd: "0.00",
      mutual_fund: "0.00",
      stock: "0.00",
    };
    for (const row of groupedHoldings) {
      classTotals[row.assetClass] = sumDecimalStrings([row.total]);
    }
    savingsTotal = classTotals.savings;
    fdRdTotal = classTotals.fd_rd;
    mfTotal = classTotals.mutual_fund;
    stocksTotal = classTotals.stock;
    liabilitiesTotal = sumDecimalStrings([liabilityRows[0]?.total ?? "0"]);
    source = "live_freeze";
  } else {
    savingsTotal = data.savingsTotal;
    fdRdTotal = data.fdRdTotal;
    mfTotal = data.mfTotal;
    stocksTotal = data.stocksTotal;
    liabilitiesTotal = data.liabilitiesTotal;
    source = "backfill";
  }

  const total = sumDecimalStrings([
    savingsTotal,
    fdRdTotal,
    mfTotal,
    stocksTotal,
  ]);
  const netWorth = subtractDecimalStrings(total, liabilitiesTotal);

  try {
    const [created] = await db
      .insert(netWorthSnapshots)
      .values({
        month: data.month,
        savingsTotal,
        fdRdTotal,
        mfTotal,
        stocksTotal,
        total,
        liabilitiesTotal,
        netWorth,
        remarks: data.remarks?.trim() || null,
        source,
      })
      .returning();

    return NextResponse.json(
      {
        ...created,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return NextResponse.json(
        {
          error: `A snapshot for ${computeShortMonthLabel(data.month)} already exists.`,
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to save snapshot" },
      { status: 500 },
    );
  }
}
