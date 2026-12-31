import { and, eq, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  creditCardStatements,
  salaryPartitions,
  transactions,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import { buildMonthSequence } from "@/lib/dates";
import {
  computeShortMonthLabel,
  formatPaiseToDecimal,
  getCurrentMonthIST,
  parseDecimalToPaise,
} from "@/lib/net-worth";
import { parseMonthRange } from "@/lib/validations/transaction";
import type {
  CashflowTrendPoint,
  CashflowTrendResponse,
} from "@/types/transactions";

const trendQuerySchema = z.object({
  months: z
    .enum(["6", "12"])
    .optional()
    .transform((v) => (v === "12" ? 12 : 6)),
  endMonth: z
    .string()
    .optional()
    .refine((v) => v === undefined || parseMonthRange(v) !== null, {
      message: "Invalid endMonth format. Expected YYYY-MM",
    }),
});

export async function GET(request: Request) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = trendQuerySchema.safeParse({
    months: searchParams.get("months") ?? undefined,
    endMonth: searchParams.get("endMonth") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid query parameters" },
      { status: 400 },
    );
  }

  const months = parsed.data.months;
  const endMonth = parsed.data.endMonth ?? getCurrentMonthIST();
  const monthSequence = buildMonthSequence(endMonth, months);

  const [expensePartitionRows, txAggRows, rewardAggRows] = await Promise.all([
    db
      .select({ amount: salaryPartitions.amount })
      .from(salaryPartitions)
      .where(
        and(
          eq(salaryPartitions.isExpensePartition, true),
          eq(salaryPartitions.active, true),
        ),
      )
      .limit(1),
    db
      .select({
        ledgerMonth: transactions.ledgerMonth,
        flow: transactions.flow,
        isFixed: transactions.isFixed,
        total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)::text`,
      })
      .from(transactions)
      .where(inArray(transactions.ledgerMonth, monthSequence))
      .groupBy(
        transactions.ledgerMonth,
        transactions.flow,
        transactions.isFixed,
      ),
    db
      .select({
        ledgerMonth: creditCardStatements.ledgerMonth,
        totalRewards: sql<string>`COALESCE(SUM(${creditCardStatements.rewards}), 0)::text`,
      })
      .from(creditCardStatements)
      .where(inArray(creditCardStatements.ledgerMonth, monthSequence))
      .groupBy(creditCardStatements.ledgerMonth),
  ]);

  const basePartitionPaise = parseDecimalToPaise(
    expensePartitionRows[0]?.amount ?? "0",
  );

  const buckets = new Map<
    string,
    {
      extraIncome: bigint;
      fixedExpenses: bigint;
      variableExpenses: bigint;
      investTotal: bigint;
      cashbacks: bigint;
    }
  >();

  for (const month of monthSequence) {
    buckets.set(month, {
      extraIncome: BigInt(0),
      fixedExpenses: BigInt(0),
      variableExpenses: BigInt(0),
      investTotal: BigInt(0),
      cashbacks: BigInt(0),
    });
  }

  for (const row of txAggRows) {
    const bucket = buckets.get(row.ledgerMonth);
    if (!bucket) continue;
    const paise = parseDecimalToPaise(row.total);
    if (row.flow === "income") {
      bucket.extraIncome += paise;
    } else if (row.flow === "invest") {
      bucket.investTotal += paise;
    } else if (row.isFixed) {
      bucket.fixedExpenses += paise;
    } else {
      bucket.variableExpenses += paise;
    }
  }

  for (const row of rewardAggRows) {
    const bucket = buckets.get(row.ledgerMonth);
    if (!bucket) continue;
    bucket.cashbacks += parseDecimalToPaise(row.totalRewards);
  }

  const points: CashflowTrendPoint[] = monthSequence.map((month) => {
    const bucket = buckets.get(month) ?? {
      extraIncome: BigInt(0),
      fixedExpenses: BigInt(0),
      variableExpenses: BigInt(0),
      investTotal: BigInt(0),
      cashbacks: BigInt(0),
    };

    const availablePaise = basePartitionPaise + bucket.extraIncome;
    const totalExpensesPaise = bucket.fixedExpenses + bucket.variableExpenses;
    const remainingPaise =
      availablePaise - totalExpensesPaise + bucket.cashbacks;

    return {
      month,
      label: computeShortMonthLabel(month),
      basePartition: formatPaiseToDecimal(basePartitionPaise),
      extraIncome: formatPaiseToDecimal(bucket.extraIncome),
      available: formatPaiseToDecimal(availablePaise),
      fixedExpenses: formatPaiseToDecimal(bucket.fixedExpenses),
      variableExpenses: formatPaiseToDecimal(bucket.variableExpenses),
      totalExpenses: formatPaiseToDecimal(totalExpensesPaise),
      investTotal: formatPaiseToDecimal(bucket.investTotal),
      cashbacks: formatPaiseToDecimal(bucket.cashbacks),
      remaining: formatPaiseToDecimal(remainingPaise),
    };
  });

  const response: CashflowTrendResponse = {
    endMonth,
    months,
    points,
  };

  return NextResponse.json(response, { status: 200 });
}
