import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  creditCardStatements,
  paymentMethods,
  salaryPartitions,
  transactions,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseMonthRange } from "@/lib/validations/transaction";

function toPaise(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

function fromPaise(paise: number): string {
  return (paise / 100).toFixed(2);
}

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
  const month = searchParams.get("month");

  if (!month) {
    return NextResponse.json(
      { error: "Month parameter is required (format: YYYY-MM)" },
      { status: 400 },
    );
  }

  if (!parseMonthRange(month)) {
    return NextResponse.json(
      { error: "Invalid month format. Expected YYYY-MM" },
      { status: 400 },
    );
  }

  const [expensePartition] = await db
    .select({
      name: salaryPartitions.name,
      amount: salaryPartitions.amount,
    })
    .from(salaryPartitions)
    .where(
      and(
        eq(salaryPartitions.isExpensePartition, true),
        eq(salaryPartitions.active, true),
      ),
    )
    .limit(1);

  const txRows = await db
    .select({
      amount: transactions.amount,
      flow: transactions.flow,
      isFixed: transactions.isFixed,
      paymentKind: paymentMethods.kind,
    })
    .from(transactions)
    .leftJoin(
      paymentMethods,
      eq(transactions.paymentMethodId, paymentMethods.id),
    )
    .where(eq(transactions.ledgerMonth, month));

  let extraIncomePaise = 0;
  let fixedPaise = 0;
  let variablePaise = 0;
  let creditPaise = 0;
  let debitPaise = 0;

  for (const row of txRows) {
    const paise = toPaise(row.amount);
    if (row.flow === "income") {
      extraIncomePaise += paise;
    } else if (row.flow === "expense") {
      if (row.isFixed) {
        fixedPaise += paise;
      } else {
        variablePaise += paise;
      }

      if (row.paymentKind === "credit") {
        creditPaise += paise;
      } else {
        debitPaise += paise;
      }
    }
  }

  const statementRows = await db
    .select({
      rewards: creditCardStatements.rewards,
    })
    .from(creditCardStatements)
    .where(eq(creditCardStatements.ledgerMonth, month));

  let cashbacksPaise = 0;
  for (const row of statementRows) {
    cashbacksPaise += toPaise(row.rewards);
  }

  const basePartitionPaise = toPaise(expensePartition?.amount);
  const availablePaise = basePartitionPaise + extraIncomePaise;
  const remainingPaise =
    availablePaise - fixedPaise - variablePaise + cashbacksPaise;

  return NextResponse.json(
    {
      income: fromPaise(availablePaise),
      basePartition: fromPaise(basePartitionPaise),
      extraIncome: fromPaise(extraIncomePaise),
      available: fromPaise(availablePaise),
      expensePartitionName: expensePartition?.name ?? null,
      fixedExpenses: fromPaise(fixedPaise),
      variableExpenses: fromPaise(variablePaise),
      creditSpend: fromPaise(creditPaise),
      debitSpend: fromPaise(debitPaise),
      cashbacks: fromPaise(cashbacksPaise),
      savings: fromPaise(remainingPaise),
      remaining: fromPaise(remainingPaise),
    },
    { status: 200 },
  );
}
