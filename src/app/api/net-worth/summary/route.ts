import { asc, desc, eq, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  holdings,
  liabilities,
  netWorthFlows,
  netWorthSnapshots,
  salaryHistory,
  salaryPartitions,
  salarySettings,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  ASSET_CLASS_LABELS,
  ASSET_CLASS_ORDER,
  computeAllocationPct,
  computeCagrPct,
  computeDiffPct,
  computeMonthlySavingsBaseline,
  enrichSnapshots,
  getCurrentMonthIST,
  getMonthDelta,
  isTimestampBeforeMonth,
  parseDecimalToPaise,
  subtractDecimalStrings,
  sumDecimalStrings,
} from "@/lib/net-worth";
import { parseMonthRange } from "@/lib/validations/transaction";
import type { AssetClass, NetWorthSummary } from "@/types/net-worth";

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

  const currentMonth = getCurrentMonthIST();
  const currentMonthStart = `${currentMonth}-01`;
  const range = parseMonthRange(currentMonth);

  const [
    groupedHoldings,
    allHoldingTimestamps,
    liabilityRows,
    snapshotRows,
    flowAgg,
    salaryHistoryLatest,
    salarySettingsRow,
    partitionRows,
  ] = await Promise.all([
    db
      .select({
        assetClass: holdings.assetClass,
        total: sql<string>`COALESCE(SUM(${holdings.amount}), 0)::text`,
        sipTotal: sql<string>`COALESCE(SUM(${holdings.monthlySip}), 0)::text`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(holdings)
      .groupBy(holdings.assetClass),
    db.select({ updatedAt: holdings.updatedAt }).from(holdings),
    db
      .select({
        total: sql<string>`COALESCE(SUM(${liabilities.amount}), 0)::text`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(liabilities),
    db.select().from(netWorthSnapshots).orderBy(asc(netWorthSnapshots.month)),
    range
      ? db
          .select({
            direction: netWorthFlows.direction,
            total: sql<string>`COALESCE(SUM(${netWorthFlows.amount}), 0)::text`,
            count: sql<number>`COUNT(*)::int`,
          })
          .from(netWorthFlows)
          .where(
            sql`${netWorthFlows.date} >= ${range.startDate} AND ${netWorthFlows.date} < ${range.endDate}`,
          )
          .groupBy(netWorthFlows.direction)
      : Promise.resolve([]),
    db
      .select({
        effectiveFrom: salaryHistory.effectiveFrom,
        monthlySalary: salaryHistory.monthlySalary,
      })
      .from(salaryHistory)
      .where(lte(salaryHistory.effectiveFrom, currentMonthStart))
      .orderBy(desc(salaryHistory.effectiveFrom))
      .limit(2),
    db
      .select({ monthlySalary: salarySettings.monthlySalary })
      .from(salarySettings)
      .where(eq(salarySettings.singleton, true))
      .limit(1),
    db
      .select({
        amount: salaryPartitions.amount,
        kind: salaryPartitions.kind,
        active: salaryPartitions.active,
      })
      .from(salaryPartitions)
      .where(eq(salaryPartitions.active, true)),
  ]);

  const classTotals: Record<AssetClass, string> = {
    savings: "0.00",
    fd_rd: "0.00",
    mutual_fund: "0.00",
    stock: "0.00",
  };
  let holdingsCount = 0;
  const sipParts: string[] = [];

  for (const row of groupedHoldings) {
    classTotals[row.assetClass] = sumDecimalStrings([row.total]);
    holdingsCount += row.count;
    sipParts.push(row.sipTotal);
  }

  let staleHoldingsCount = 0;
  for (const row of allHoldingTimestamps) {
    if (isTimestampBeforeMonth(row.updatedAt, currentMonth)) {
      staleHoldingsCount += 1;
    }
  }

  const grossAssets = sumDecimalStrings(
    ASSET_CLASS_ORDER.map((c) => classTotals[c]),
  );
  const liabilitiesTotal = sumDecimalStrings([liabilityRows[0]?.total ?? "0"]);
  const liabilitiesCount = liabilityRows[0]?.count ?? 0;
  const netWorth = subtractDecimalStrings(grossAssets, liabilitiesTotal);
  const totalMonthlySip = sumDecimalStrings(sipParts);

  const latestSalary = salaryHistoryLatest[0] ?? null;
  const prevSalary = salaryHistoryLatest[1] ?? null;
  const fallbackSalary = salarySettingsRow[0]?.monthlySalary ?? "0.00";
  const salarySource: NetWorthSummary["salarySource"] = latestSalary
    ? "salary_history"
    : parseDecimalToPaise(fallbackSalary) > BigInt(0)
      ? "settings"
      : "none";
  const currentSalary = sumDecimalStrings([
    latestSalary?.monthlySalary ?? fallbackSalary,
  ]);
  const hasSalaryConfigured = salarySource !== "none";

  let currentMonthAdditionsTotal = "0.00";
  let currentMonthAdditionsCount = 0;
  let currentMonthWithdrawalsTotal = "0.00";
  let currentMonthWithdrawalsCount = 0;
  for (const row of flowAgg) {
    if (row.direction === "addition") {
      currentMonthAdditionsTotal = sumDecimalStrings([row.total]);
      currentMonthAdditionsCount = row.count;
    } else {
      currentMonthWithdrawalsTotal = sumDecimalStrings([row.total]);
      currentMonthWithdrawalsCount = row.count;
    }
  }

  const flowBaseline = computeMonthlySavingsBaseline({
    currentSalary,
    hasSalaryConfigured,
    partitions: partitionRows,
    holdingsMonthlySip: totalMonthlySip,
    monthAdditions: currentMonthAdditionsTotal,
    monthWithdrawals: currentMonthWithdrawalsTotal,
  });

  const allocations = ASSET_CLASS_ORDER.map((assetClass) => ({
    assetClass,
    label: ASSET_CLASS_LABELS[assetClass],
    total: classTotals[assetClass],
    pct: computeAllocationPct(classTotals[assetClass], grossAssets),
  }));

  const enrichedDesc = enrichSnapshots(snapshotRows);
  const latestSnapshot = enrichedDesc[0] ?? null;
  const earliestSnapshot = enrichedDesc[enrichedDesc.length - 1] ?? null;
  const snapshotSpanMonths =
    earliestSnapshot && latestSnapshot
      ? getMonthDelta(earliestSnapshot.month, latestSnapshot.month)
      : 0;
  const cagrPct =
    earliestSnapshot && latestSnapshot
      ? computeCagrPct(
          earliestSnapshot.netWorth,
          latestSnapshot.netWorth,
          snapshotSpanMonths,
        )
      : null;
  const cumulativeGrowthPct =
    earliestSnapshot &&
    latestSnapshot &&
    earliestSnapshot.id !== latestSnapshot.id
      ? computeDiffPct(latestSnapshot.netWorth, earliestSnapshot.netWorth)
      : null;

  const hasCurrentMonthSnapshot = snapshotRows.some(
    (row) => row.month === currentMonthStart,
  );

  const summary: NetWorthSummary = {
    currentMonth,
    savingsTotal: classTotals.savings,
    fdRdTotal: classTotals.fd_rd,
    mfTotal: classTotals.mutual_fund,
    stocksTotal: classTotals.stock,
    grossAssets,
    liabilitiesTotal,
    netWorth,
    totalMonthlySip,
    autoSipAmount: flowBaseline.autoSipAmount,
    sipSourceMismatch: flowBaseline.sipSourceMismatch,
    currentSalary,
    previousSalary: prevSalary?.monthlySalary ?? null,
    latestSalaryEffectiveFrom: latestSalary?.effectiveFrom ?? null,
    salarySource,
    salaryPartitionsTotal: flowBaseline.salaryPartitionsTotal,
    investPartitionsTotal: flowBaseline.investPartitionsTotal,
    savingsPartitionsTotal: flowBaseline.savingsPartitionsTotal,
    unallocatedSalary: flowBaseline.unallocatedSalary,
    salaryAccountLeftover: flowBaseline.salaryAccountLeftover,
    expectedMonthlyAddition: flowBaseline.expectedMonthlyAddition,
    holdingsCount,
    staleHoldingsCount,
    liabilitiesCount,
    currentMonthAdditionsTotal,
    currentMonthAdditionsCount,
    currentMonthWithdrawalsTotal,
    currentMonthWithdrawalsCount,
    netMonthlyFlow: flowBaseline.netMonthlyFlow,
    allocations,
    latestSnapshot,
    cagrPct,
    cumulativeGrowthPct,
    snapshotSpanMonths,
    hasCurrentMonthSnapshot,
  };

  return NextResponse.json(summary, { status: 200 });
}
